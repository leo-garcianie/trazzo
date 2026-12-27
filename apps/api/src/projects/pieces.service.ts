import { HttpStatus, Injectable } from '@nestjs/common';
import type {
  CreatePieces,
  DeletedPiece,
  MovePiece,
  Piece,
  PieceStatus,
  UpdatePiece,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Session } from '../access/session.js';
import { notify } from '../activity/notify.js';
import { recordActivity } from '../activity/record.js';
import { DatabaseService } from '../database/database.service.js';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { once } from '../idempotency/once.js';
import { notFound, requireRole } from '../workspaces/roles.js';
import { addPieces, saveCost } from './add-pieces.js';
import { editablePiece } from './piece-access.js';
import { pieceRows, readPiece, toPiece } from './piece-rows.js';
import { changeStatus, conflict, NEXT_REVISION } from './piece-moves.js';
import {
  editableProject,
  readableProject,
  requireMember,
} from './project-access.js';

@Injectable()
export class PiecesService {
  constructor(private readonly database: DatabaseService) {}

  list(session: Session, projectId: string): Promise<Piece[]> {
    const { profileId } = session;
    return this.database.read(session, async (tx) => {
      const project = await readableProject(tx, projectId, profileId);
      const role = await requireRole(
        tx,
        project.workspaceId,
        profileId,
        'viewer',
      );
      const rows = await pieceRows(tx)
        .where('p.project_id', '=', projectId)
        .where('p.deleted_at', 'is', null)
        .orderBy('p.status')
        .orderBy('p.position')
        .orderBy('p.id')
        .execute();
      return rows.map((row) => toPiece(row, role));
    });
  }

  /** The ones that can still be recovered, last deleted first. */
  listDeleted(session: Session, projectId: string): Promise<DeletedPiece[]> {
    return this.database.read(session, async (tx) => {
      await editableProject(tx, projectId, session.profileId);
      const rows = await tx
        .selectFrom('app.pieces')
        .where('project_id', '=', projectId)
        .where('deleted_at', 'is not', null)
        .orderBy('deleted_at', 'desc')
        .orderBy('id')
        .select(['id', 'kind', 'title', 'deleted_at'])
        .execute();
      return rows.map(({ deleted_at, ...piece }) => ({
        ...piece,
        deletedAt: deleted_at!.toISOString(),
      }));
    });
  }

  get(session: Session, id: string): Promise<Piece> {
    return this.database.read(session, (tx) => readPiece(tx, session, id));
  }

  create(
    session: Session,
    projectId: string,
    { pieces, aiMessageId }: CreatePieces,
    key?: string,
  ): Promise<Piece[]> {
    const { profileId } = session;
    return this.as(session, async (tx) => {
      const { workspaceId } = await editableProject(tx, projectId, profileId);
      const request = { profileId, key, action: 'piece.create' };
      return once(
        tx,
        { ...request, projectId, pieces, aiMessageId },
        async () => {
          if (aiMessageId) await requireProposal(tx, projectId, aiMessageId);
          for (const piece of pieces) requireOrder(piece.startsOn, piece.dueOn);
          for (const person of new Set(pieces.map((piece) => piece.assigneeId)))
            await requireMember(tx, workspaceId, person);
          const project = { id: projectId, workspaceId };
          const ids = await addPieces(tx, project, profileId, pieces, {
            byAi: aiMessageId !== undefined,
          });
          const role = await requireRole(tx, workspaceId, profileId, 'editor');
          const rows = await pieceRows(tx)
            .where('p.id', 'in', ids)
            .orderBy('p.position')
            .execute();
          return rows.map((row) => toPiece(row, role));
        },
      );
    });
  }

  update(
    session: Session,
    id: string,
    { revision, ...changes }: UpdatePiece,
  ): Promise<Piece> {
    return this.change(
      session,
      id,
      revision,
      async (tx, { piece, project, where }) => {
        requireOrder(
          changes.startsOn === undefined ? piece.starts_on : changes.startsOn,
          changes.dueOn === undefined ? piece.due_on : changes.dueOn,
        );
        await requireMember(tx, project.workspaceId, changes.assigneeId);
        await tx
          .updateTable('app.pieces')
          .set({
            title: changes.title,
            summary: changes.summary,
            assignee_id: changes.assigneeId,
            starts_on: changes.startsOn,
            due_on: changes.dueOn,
          })
          .set(NEXT_REVISION)
          .where('id', '=', id)
          .execute();
        await saveCost(tx, id, project.workspaceId, changes.costMinor);
        const event = await recordActivity(tx, where, 'piece.updated', {
          fields: Object.keys(changes),
        });
        if (changes.assigneeId && changes.assigneeId !== piece.assignee_id) {
          await notify(tx, event, 'assignment', [changes.assigneeId]);
        }
      },
    );
  }

  move(
    session: Session,
    id: string,
    { revision, status, afterId }: MovePiece,
  ): Promise<Piece> {
    const { profileId } = session;
    return this.change(
      session,
      id,
      revision,
      async (tx, { piece, project, where }) => {
        if (status !== piece.status) {
          await changeStatus(tx, {
            piece,
            to: status,
            profileId,
            requiresClientApproval: project.requiresClientApproval,
          });
        }
        const position = await findPosition(tx, piece, status, afterId);
        await tx
          .updateTable('app.pieces')
          .set({
            status,
            position,
            delivered_at:
              status !== 'delivered'
                ? null
                : (piece.delivered_at ?? sql<Date>`now()`),
          })
          .set(NEXT_REVISION)
          .where('id', '=', id)
          .execute();
        // Changing the order inside a column is not news.
        if (status === piece.status) return;
        const change = { from: piece.status, to: status };
        const event = await recordActivity(tx, where, 'piece.moved', change);
        if (status === 'in_review') {
          await notify(tx, event, 'review', [project.leadId]);
        }
        if (status === 'approved') {
          const people = [piece.assignee_id, piece.created_by];
          await notify(tx, event, 'review', people);
        }
      },
    );
  }

  delete(session: Session, id: string): Promise<void> {
    return this.setDeleted(session, id, true);
  }

  async restore(session: Session, id: string): Promise<Piece> {
    await this.setDeleted(session, id, false);
    return this.get(session, id);
  }

  private setDeleted(session: Session, id: string, deleted: boolean) {
    const { profileId } = session;
    return this.as(session, async (tx) => {
      const found = await editablePiece(tx, id, profileId, {
        evenDeleted: true,
      });
      if ((found.piece.deleted_at !== null) === deleted) return;
      await tx
        .updateTable('app.pieces')
        .set({ deleted_at: deleted ? sql<Date>`now()` : null })
        .set(NEXT_REVISION)
        .where('id', '=', id)
        .execute();
      const event = deleted ? 'piece.deleted' : 'piece.restored';
      await recordActivity(tx, found.where, event, {});
    });
  }

  /** Changes a piece only if it is still as the person last saw it. */
  private change(
    session: Session,
    id: string,
    revision: number,
    run: (
      tx: Tx,
      context: Awaited<ReturnType<typeof editablePiece>>,
    ) => Promise<void>,
  ): Promise<Piece> {
    return this.as(session, async (tx) => {
      const context = await editablePiece(tx, id, session.profileId);
      if (context.piece.revision !== revision) {
        throw conflict(
          'piece.revision_conflict',
          'Piece was changed by someone else',
          { piece: await readPiece(tx, session, id) },
        );
      }
      await run(tx, context);
      return readPiece(tx, session, id);
    });
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }
}

/** Halfway between its new neighbours, so the others stay where they are. */
async function findPosition(
  tx: Tx,
  piece: { id: string; project_id: string },
  status: PieceStatus,
  afterId: string | null,
) {
  const column = () =>
    tx
      .selectFrom('app.pieces')
      .where('project_id', '=', piece.project_id)
      .where('status', '=', status)
      .where('deleted_at', 'is', null)
      .where('id', '<>', piece.id)
      .orderBy('position')
      .orderBy('id')
      .select(['id', 'position'])
      .execute();
  const between = (others: { id: string; position: number }[]) => {
    // If the neighbour has just left the column, it goes last.
    const found = others.findIndex(({ id }) => id === afterId);
    const index =
      afterId === null ? 0 : found === -1 ? others.length : found + 1;
    const above = others[index - 1]?.position ?? (others[0]?.position ?? 1) - 2;
    const below = others[index]?.position ?? above + 2;
    const middle = (above + below) / 2;
    return middle > above && middle < below ? middle : null;
  };

  const others = await column();
  const position = between(others);
  if (position !== null) return position;
  // After many moves in the same spot there are no numbers left in between.
  for (const [index, { id }] of others.entries()) {
    await tx
      .updateTable('app.pieces')
      .set({ position: index + 1 })
      .where('id', '=', id)
      .execute();
  }
  return between(await column())!;
}

/** An answer with pieces, from one of their conversations here. */
async function requireProposal(tx: Tx, projectId: string, messageId: string) {
  const message = await tx
    .selectFrom('app.ai_messages as m')
    .innerJoin('app.ai_conversations as c', 'c.id', 'm.conversation_id')
    .where('m.id', '=', messageId)
    .where('c.project_id', '=', projectId)
    .where('m.proposal', 'is not', null)
    .select('m.id')
    .executeTakeFirst();
  if (!message) throw notFound('Message');
}

function requireOrder(startsOn?: string | null, dueOn?: string | null) {
  if (!startsOn || !dueOn || startsOn <= dueOn) return;
  throw new AppError(
    HttpStatus.BAD_REQUEST,
    'request.invalid',
    'It cannot start after it is due',
  );
}
