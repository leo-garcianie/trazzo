import { HttpStatus, Injectable } from '@nestjs/common';
import type { AccountExport, Me, UpdateMe } from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Session } from '../access/session.js';
import { DatabaseService } from '../database/database.service.js';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { myWorkspaces, openAccount } from './account.js';

@Injectable()
export class AccountService {
  constructor(private readonly database: DatabaseService) {}

  get(session: Session): Promise<Me> {
    // The first visit of someone with an account creates it.
    return session.anonymous
      ? this.database.read(session, (tx) => readMe(tx, session))
      : this.as(session, (tx) => readMe(tx, session));
  }

  update(session: Session, changes: UpdateMe): Promise<Me> {
    return this.as(session, async (tx) => {
      await openAccount(tx, session);
      await tx
        .updateTable('app.profiles')
        .set({
          full_name: changes.fullName,
          job_title: changes.jobTitle,
          locale: changes.locale,
          timezone: changes.timezone,
        })
        .where('id', '=', session.profileId)
        .execute();
      return readMe(tx, session);
    });
  }

  export(session: Session): Promise<AccountExport> {
    const { profileId, email = null } = session;
    return this.as(session, async (tx) => {
      const { profile, workspaces } = await readMe(tx, session);
      const comments = await tx
        .selectFrom('app.comments as c')
        .innerJoin('app.comment_threads as t', 't.id', 'c.thread_id')
        .where('c.actor_profile_id', '=', profileId)
        .where('c.deleted_at', 'is', null)
        .orderBy('c.created_at')
        .select(['t.piece_id as pieceId', 'c.body', 'c.created_at'])
        .execute();
      const reviews = await tx
        .selectFrom('app.reviews')
        .where('actor_profile_id', '=', profileId)
        .orderBy('created_at')
        .select(['piece_id as pieceId', 'decision', 'created_at'])
        .execute();
      const conversations = await tx
        .selectFrom('app.ai_conversations')
        .where('profile_id', '=', profileId)
        .orderBy('created_at')
        .select(['id', 'title', 'created_at'])
        .execute();
      const messages = await tx
        .selectFrom('app.ai_messages as m')
        .innerJoin('app.ai_conversations as c', 'c.id', 'm.conversation_id')
        .where('c.profile_id', '=', profileId)
        .orderBy('m.created_at')
        .select(['m.conversation_id', 'm.role', 'm.content'])
        .execute();

      return {
        profile: { ...profile, email },
        workspaces,
        comments: comments.map(withDate),
        reviews: reviews.map(withDate),
        conversations: conversations.map(({ id, title, created_at }) => ({
          title,
          createdAt: created_at.toISOString(),
          messages: messages
            .filter((message) => message.conversation_id === id)
            .map(({ role, content }) => ({ role, content })),
        })),
      };
    });
  }

  /**
   * Whoever is the only owner of a workspace first hands it over, by giving
   * the role to someone else, or agrees to delete it with everything inside.
   */
  delete(session: Session, deleteWorkspaces: string[]): Promise<void> {
    return this.as(session, async (tx) => {
      await openAccount(tx, session);
      // Saved answers may include names the person chose.
      await tx
        .deleteFrom('app.idempotency_keys')
        .where('profile_id', '=', session.profileId)
        .execute();
      const { rows } = await sql<{ id: string }>`
        select app.delete_account(${deleteWorkspaces}::uuid[]) as id
      `.execute(tx);
      if (rows.length === 0) return;

      const workspaces = await tx
        .selectFrom('app.workspaces as w')
        .innerJoin('app.memberships as m', 'm.workspace_id', 'w.id')
        .where(
          'w.id',
          'in',
          rows.map(({ id }) => id),
        )
        .groupBy(['w.id', 'w.name'])
        .orderBy('w.name')
        .select(['w.id', 'w.name', sql<number>`count(*)::int`.as('people')])
        .execute();
      throw new AppError(
        HttpStatus.CONFLICT,
        'account.only_owner',
        'Hand over these workspaces or agree to delete them',
        { workspaces },
      );
    });
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }
}

async function readMe(tx: Tx, session: Session): Promise<Me> {
  const profile = await openAccount(tx, session);
  const workspaces = await myWorkspaces(tx, session)
    .orderBy('w.created_at')
    .orderBy('w.id')
    .execute();
  return { profile, workspaces };
}

function withDate<T extends { created_at: Date }>({ created_at, ...row }: T) {
  return { ...row, createdAt: created_at.toISOString() };
}
