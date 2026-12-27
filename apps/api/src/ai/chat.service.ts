import {
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  proposedPieceSchema,
  type AiMessage,
  type Ask,
  type ChatEvent,
  type Conversation,
  type Page,
  type PageQuery,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Session } from '../access/session.js';
import { readCredits } from '../billing/credits.js';
import type { Env } from '../config/env.js';
import { DatabaseService } from '../database/database.service.js';
import { DATE, readCursor, toPage, UUID } from '../database/pages.js';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import {
  editableProject,
  readableProject,
} from '../projects/project-access.js';
import { notFound } from '../workspaces/roles.js';
import { closeRequest, openRequest } from './ledger.js';
import { CHAT_MAX_CREDITS, chatCredits, chatMaxUsd } from './prices.js';
import { readContext } from './project-context.js';
import { RESUME } from './prompts.js';
import {
  aiUnavailable,
  TextModel,
  type ChatPart,
  type Turn,
} from './text-model.js';

const MAX_TURNS = 40;
const TITLE_LENGTH = 80;
const SAVE_EVERY_MS = 2000;

type Emit = (event: ChatEvent) => void;
type Running = { stop: AbortController; finished: Promise<void> };

@Injectable()
export class ChatService implements BeforeApplicationShutdown {
  private readonly logger = new Logger(ChatService.name);
  private readonly running = new Map<string, Running>();
  private readonly dailyBudget: number;

  constructor(
    private readonly database: DatabaseService,
    private readonly model: TextModel,
    @Inject(ConfigService) config: ConfigService<Env, true>,
  ) {
    this.dailyBudget = config.get('AI_DAILY_BUDGET_USD', { infer: true });
  }

  /** Each conversation belongs to one person: the database hides the rest. */
  conversations(session: Session, projectId: string): Promise<Conversation[]> {
    const { profileId } = session;
    return this.database.read(session, async (tx) => {
      await readableProject(tx, projectId, profileId, 'editor');
      const rows = await conversationRows(tx)
        .where('project_id', '=', projectId)
        .orderBy('updated_at', 'desc')
        .limit(50)
        .execute();
      return rows.map(toConversation);
    });
  }

  create(session: Session, projectId: string): Promise<Conversation> {
    const { profileId } = session;
    return this.as(session, async (tx) => {
      await editableProject(tx, projectId, profileId);
      const { id } = await tx
        .insertInto('app.ai_conversations')
        .values({ project_id: projectId, profile_id: profileId })
        .returning('id')
        .executeTakeFirstOrThrow();
      return toConversation(await findConversation(tx, id));
    });
  }

  /** The newest first. */
  messages(
    session: Session,
    conversationId: string,
    { cursor, limit }: PageQuery,
  ): Promise<Page<AiMessage>> {
    const after = readCursor(cursor, [DATE, UUID]);
    return this.database.read(session, async (tx) => {
      await findConversation(tx, conversationId);
      const rows = await messageRows(tx)
        .where('conversation_id', '=', conversationId)
        .$if(after !== null, (q) =>
          q.where(
            sql<boolean>`(created_at, id) < (${after![0]}::timestamptz, ${after![1]}::uuid)`,
          ),
        )
        .orderBy('created_at', 'desc')
        .orderBy('id', 'desc')
        .limit(limit + 1)
        .execute();
      return toPage(rows, limit, (row) => [row.place, row.id], toMessage);
    });
  }

  /**
   * Answers little by little. If the person leaves, it finishes anyway and
   * the answer is there when they come back.
   */
  async ask(
    session: Session,
    conversationId: string,
    ask: Ask,
    emit: Emit,
  ): Promise<void> {
    if (!this.model.ready) throw aiUnavailable();
    const { profileId } = session;
    const { project, history, context, sources, locale } = await this.as(
      session,
      async (tx) => {
        const conversation = await findConversation(tx, conversationId);
        const { project_id } = conversation;
        const project = await editableProject(tx, project_id, profileId);
        const rows = await messageRows(tx)
          .where('conversation_id', '=', conversationId)
          .orderBy('created_at', 'desc')
          .orderBy('id', 'desc')
          .limit(MAX_TURNS)
          .execute();
        const read = await readContext(tx, project_id, profileId);
        return { project, history: rows.reverse(), ...read };
      },
    );
    const last = history.at(-1);
    if (last?.status === 'streaming') throw busy();
    const resumed = 'resume' in ask ? last : undefined;
    if (
      'resume' in ask &&
      (last?.role !== 'assistant' || last.status === 'complete')
    ) {
      throw new AppError(
        HttpStatus.CONFLICT,
        'ai.nothing_to_resume',
        'The last answer is complete',
      );
    }

    const turns = history.flatMap(toTurn);
    if ('text' in ask) turns.push({ role: 'user', text: ask.text });
    else if (last?.content) turns.push({ role: 'user', text: RESUME });
    const letters =
      context.length + turns.reduce((sum, { text }) => sum + text.length, 0);

    const { requestId, question, answer } = await this.asService(async (tx) => {
      const id = await openRequest(
        tx,
        {
          workspaceId: project.workspaceId,
          projectId: project.id,
          profileId,
          kind: 'chat',
          input: { conversationId },
          credits: CHAT_MAX_CREDITS,
          usd: chatMaxUsd(letters),
        },
        this.dailyBudget,
      );
      await tx
        .updateTable('app.ai_conversations')
        .set({
          updated_at: sql<Date>`now()`,
          ...('text' in ask && {
            title: sql<string>`case title when '' then ${titleOf(ask.text)} else title end`,
          }),
        })
        .where('id', '=', conversationId)
        .execute();
      const messages = { conversationId, requestId: id, sources };
      return {
        requestId: id,
        question:
          'text' in ask
            ? await addQuestion(tx, conversationId, ask.text)
            : null,
        answer: await startAnswer(tx, messages, resumed?.id),
      };
    });

    const stop = new AbortController();
    const finished = this.answer({
      requestId,
      workspaceId: project.workspaceId,
      answer,
      emit,
      parts: this.model.chat({
        locale: ask.locale ?? locale,
        context,
        turns,
        signal: stop.signal,
      }),
    });
    this.running.set(answer.id, { stop, finished });
    emit({ type: 'start', question, answer });
    try {
      await finished;
    } finally {
      this.running.delete(answer.id);
    }
  }

  /** What it had written stays. */
  async stop(session: Session, messageId: string): Promise<void> {
    const message = await this.as(session, (tx) => findMessage(tx, messageId));
    const running = this.running.get(messageId);
    if (message.status !== 'streaming' || !running) return;
    running.stop.abort();
    await running.finished;
  }

  /** Keeps what was written before the process ends. */
  async beforeApplicationShutdown() {
    const running = [...this.running.values()];
    running.forEach(({ stop }) => stop.abort());
    await Promise.allSettled(running.map(({ finished }) => finished));
  }

  private async answer({
    requestId,
    workspaceId,
    answer,
    parts,
    emit,
  }: {
    requestId: string;
    workspaceId: string;
    answer: AiMessage;
    parts: ReturnType<TextModel['chat']>;
    emit: Emit;
  }) {
    // Lets `ask` say that it started before anything is written.
    await Promise.resolve();
    let content = answer.content;
    let savedAt = Date.now();
    let end: Extract<ChatPart, { type: 'end' }> = {
      type: 'end',
      reason: 'failed',
      costUsd: 0,
    };
    try {
      for await (const part of parts) {
        if (part.type === 'end') {
          end = part;
          break;
        }
        content += part.text;
        emit(part);
        if (Date.now() - savedAt < SAVE_EVERY_MS) continue;
        savedAt = Date.now();
        await this.asService((tx) => saveMessage(tx, answer.id, { content }));
      }
    } catch (error) {
      end = { type: 'end', reason: 'failed', costUsd: 0, error };
    }
    if (end.reason === 'failed') {
      this.logger.error(`AI request ${requestId} failed`, end.error);
    }

    const { reason, costUsd } = end;
    const error =
      reason === 'refused'
        ? 'ai.refused'
        : reason === 'failed'
          ? 'ai.failed'
          : null;
    // What a refused answer had written must not be used.
    if (reason === 'refused') content = answer.content;
    const proposal = proposedPieceSchema
      .array()
      .min(1)
      .max(20)
      .safeParse(end.proposal);
    const { used, left, saved } = await this.asService(async (tx) => {
      const used = await closeRequest(tx, requestId, {
        status: error ? 'failed' : 'done',
        // What fails is not charged.
        credits: error ? 0 : chatCredits(costUsd),
        usd: costUsd,
        error: error ?? undefined,
      });
      const row = await saveMessage(tx, answer.id, {
        content,
        status: error ? 'failed' : reason === 'cut' ? 'stopped' : 'complete',
        proposal: proposal.success ? JSON.stringify(proposal.data) : null,
      });
      const { left } = await readCredits(tx, workspaceId);
      return { used: used ?? 0, left, saved: row };
    });
    emit({
      type: 'end',
      answer: saved ?? answer,
      credits: { used, left },
      error,
    });
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }

  private asService<T>(run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_service' }, run);
  }
}

function conversationRows(tx: Tx) {
  return tx
    .selectFrom('app.ai_conversations')
    .select(['id', 'project_id', 'title', 'updated_at']);
}

async function findConversation(tx: Tx, id: string) {
  const row = await conversationRows(tx)
    .where('id', '=', id)
    .executeTakeFirst();
  if (!row) throw notFound('Conversation');
  return row;
}

function toConversation(
  row: Awaited<ReturnType<typeof findConversation>>,
): Conversation {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    updatedAt: row.updated_at.toISOString(),
  };
}

const MESSAGE_COLUMNS = [
  'id',
  'role',
  'content',
  'status',
  'sources',
  'proposal',
  'created_at',
] as const;

function messageRows(tx: Tx) {
  return tx
    .selectFrom('app.ai_messages')
    .select(MESSAGE_COLUMNS)
    .select(sql<string>`created_at::text`.as('place'));
}

export async function findMessage(tx: Tx, id: string) {
  const row = await messageRows(tx).where('id', '=', id).executeTakeFirst();
  if (!row) throw notFound('Message');
  return row;
}

type MessageRow = Omit<Awaited<ReturnType<typeof findMessage>>, 'place'>;

function toMessage(row: MessageRow): AiMessage {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    status: row.status,
    sources: row.sources,
    proposal: row.proposal,
    createdAt: row.created_at.toISOString(),
  };
}

/** What the model remembers of a message. */
function toTurn({ role, content, proposal }: MessageRow): Turn[] {
  const pieces = proposal
    ? `[You proposed these pieces: ${JSON.stringify(proposal)}]`
    : '';
  const text = [content, pieces].filter(Boolean).join('\n\n');
  return text ? [{ role, text }] : [];
}

function titleOf(text: string) {
  const line = text.replace(/\s+/g, ' ');
  if (line.length <= TITLE_LENGTH) return line;
  return `${line.slice(0, TITLE_LENGTH - 1)}…`;
}

// Both are written in the same transaction. The answer goes a bit later, so
// it is always after its question even if the clock did not move.
const NOW = sql<Date>`clock_timestamp()`;
const NEXT = sql<Date>`clock_timestamp() + interval '1 millisecond'`;

async function addQuestion(tx: Tx, conversationId: string, content: string) {
  const row = await tx
    .insertInto('app.ai_messages')
    .values({
      conversation_id: conversationId,
      role: 'user',
      content,
      created_at: NOW,
    })
    .returning(MESSAGE_COLUMNS)
    .executeTakeFirstOrThrow();
  return toMessage(row);
}

async function startAnswer(
  tx: Tx,
  message: {
    conversationId: string;
    requestId: string;
    sources: AiMessage['sources'];
  },
  resumedId?: string,
) {
  const values = {
    ai_request_id: message.requestId,
    sources: JSON.stringify(message.sources),
    status: 'streaming' as const,
  };
  // Another request may have started since the history was read.
  const row = resumedId
    ? await tx
        .updateTable('app.ai_messages')
        .set(values)
        .where('id', '=', resumedId)
        .where('status', 'in', ['stopped', 'failed'])
        .returning(MESSAGE_COLUMNS)
        .executeTakeFirst()
    : await tx
        .insertInto('app.ai_messages')
        .values({
          ...values,
          conversation_id: message.conversationId,
          role: 'assistant',
          created_at: NEXT,
        })
        .onConflict((conflict) =>
          conflict
            .column('conversation_id')
            .where('status', '=', 'streaming')
            .doNothing(),
        )
        .returning(MESSAGE_COLUMNS)
        .executeTakeFirst();
  if (!row) throw busy();
  return toMessage(row);
}

/** Null if the conversation is gone. */
async function saveMessage(
  tx: Tx,
  id: string,
  changes: {
    content: string;
    status?: AiMessage['status'];
    proposal?: string | null;
  },
) {
  const row = await tx
    .updateTable('app.ai_messages')
    .set(changes)
    .where('id', '=', id)
    .where('status', '=', 'streaming')
    .returning(MESSAGE_COLUMNS)
    .executeTakeFirst();
  return row ? toMessage(row) : null;
}

function busy() {
  return new AppError(
    HttpStatus.CONFLICT,
    'ai.busy',
    'It is still answering the last question',
  );
}
