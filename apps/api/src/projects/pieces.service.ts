import { HttpStatus, Injectable } from '@nestjs/common';
import type {
  CreatePieces,
  MemberRole,
  MovePiece,
  Piece,
  PieceStatus,
  UpdatePiece,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Session } from '../access/session.js';
import { recordActivity } from '../activity/record.js';
import { DatabaseService } from '../database/database.service.js';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { once } from '../idempotency/once.js';
import { notFound, requireRole } from '../workspaces/roles.js';
import { addPieces, saveCost } from './add-pieces.js';
import { toPerson } from './person.js';
import { changeStatus, conflict } from './piece-moves.js';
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
    return this.as(session, async (tx) => {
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

  get(session: Session, id: string): Promise<Piece> {
    return this.as(session, (tx) => readPiece(tx, session, id));
  }

  create(
    session: Session,
    projectId: string,
    { pieces }: CreatePieces,
    key?: string,
  ): Promise<Piece[]> {
    const { profileId } = session;
    return this.as(session, async (tx) => {
      const { workspaceId } = await editableProject(tx, projectId, profileId);
      const request = { profileId, key, action: 'piece.create' };
      return once(tx, { ...request, projectId, pieces }, async () => {
        for (const piece of pieces) {
          requireOrder(piece.startsOn, piece.dueOn);
          await requireMember(tx, workspaceId, piece.assigneeId);
        }
        const project = { id: projectId, workspaceId };
        const ids = await addPieces(tx, project, profileId, pieces);
        return Promise.all(ids.map((id) => readPiece(tx, session, id)));
      });
    });
  }

  update(
    session: Session,
    id: string,
    { revision, ...changes }: UpdatePiece,
  ): Promise<Piece> {
    return this.change(session, id, revision, async (tx, piece, project) => {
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
      await recordActivity(tx, project.where, 'piece.updated', {
        fields: Object.keys(changes),
      });
    });
  }

  move(
    session: Session,
    id: string,
    { revision, status, afterId }: MovePiece,
  ): Promise<Piece> {
    const { profileId } = session;
    return this.change(session, id, revision, async (tx, piece, project) => {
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
      await recordActivity(tx, project.where, 'piece.moved', change);
    });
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
      const piece = await lockPiece(tx, id);
      const project = await editableProject(tx, piece.project_id, profileId);
      if ((piece.deleted_at !== null) === deleted) return;
      await tx
        .updateTable('app.pieces')
        .set({ deleted_at: deleted ? sql<Date>`now()` : null })
        .set(NEXT_REVISION)
        .where('id', '=', id)
        .execute();
      await recordActivity(
        tx,
        {
          workspaceId: project.workspaceId,
          profileId,
          projectId: project.id,
          pieceId: id,
        },
        deleted ? 'piece.deleted' : 'piece.restored',
        {},
      );
    });
  }

  /** Changes a piece only if it is still as the person last saw it. */
  private change(
    session: Session,
    id: string,
    revision: number,
    run: (
      tx: Tx,
      piece: Awaited<ReturnType<typeof lockPiece>>,
      project: Awaited<ReturnType<typeof editableProject>> & {
        where: Parameters<typeof recordActivity>[1];
      },
    ) => Promise<void>,
  ): Promise<Piece> {
    const { profileId } = session;
    return this.as(session, async (tx) => {
      const piece = await lockPiece(tx, id);
      const project = await editableProject(tx, piece.project_id, profileId);
      if (piece.deleted_at) throw notFound('Piece');
      if (piece.revision !== revision) {
        throw conflict(
          'piece.revision_conflict',
          'Piece was changed by someone else',
          { piece: await readPiece(tx, session, id) },
        );
      }
      const where = {
        workspaceId: project.workspaceId,
        profileId,
        projectId: project.id,
        pieceId: id,
      };
      await run(tx, piece, { ...project, where });
      return readPiece(tx, session, id);
    });
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }
}

const NEXT_REVISION = {
  revision: sql<number>`revision + 1`,
  updated_at: sql<Date>`now()`,
};

function pieceRows(tx: Tx) {
  return tx
    .selectFrom('app.pieces as p')
    .leftJoin('app.profiles as a', 'a.id', 'p.assignee_id')
    .leftJoin('app.piece_costs as c', 'c.piece_id', 'p.id')
    .selectAll('p')
    .select(['a.full_name as assignee_name', 'c.amount_minor', 'c.currency']);
}

type PieceRow = Awaited<
  ReturnType<ReturnType<typeof pieceRows>['executeTakeFirstOrThrow']>
>;

function toPiece(row: PieceRow, role: MemberRole): Piece {
  const cost =
    row.amount_minor === null || row.currency === null
      ? null
      : { amountMinor: row.amount_minor, currency: row.currency };
  return {
    id: row.id,
    projectId: row.project_id,
    kind: row.kind,
    title: row.title,
    summary: row.summary,
    status: row.status,
    position: row.position,
    assignee: toPerson(row.assignee_id, row.assignee_name),
    startsOn: row.starts_on,
    dueOn: row.due_on,
    madeWithAi: row.made_with_ai,
    revision: row.revision,
    updatedAt: row.updated_at.toISOString(),
    ...(role === 'viewer' ? {} : { cost }),
  };
}

async function readPiece(tx: Tx, { profileId }: Session, id: string) {
  const row = await pieceRows(tx)
    .where('p.id', '=', id)
    .where('p.deleted_at', 'is', null)
    .executeTakeFirst();
  if (!row) throw notFound('Piece');
  const project = await readableProject(tx, row.project_id, profileId);
  const role = await requireRole(tx, project.workspaceId, profileId, 'viewer');
  return toPiece(row, role);
}

async function lockPiece(tx: Tx, id: string) {
  const columns = [
    'id',
    'project_id',
    'kind',
    'status',
    'position',
    'starts_on',
    'due_on',
    'revision',
    'delivered_at',
    'deleted_at',
  ] as const;
  const query = tx
    .selectFrom('app.pieces')
    .where('id', '=', id)
    .select(columns);
  // Viewers cannot lock it, so read it anyway: the role check comes next and
  // explains it better than "not found".
  const piece =
    (await query.forUpdate().executeTakeFirst()) ??
    (await query.executeTakeFirst());
  if (!piece) throw notFound('Piece');
  return piece;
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

function requireOrder(startsOn?: string | null, dueOn?: string | null) {
  if (!startsOn || !dueOn || startsOn <= dueOn) return;
  throw new AppError(
    HttpStatus.BAD_REQUEST,
    'request.invalid',
    'It cannot start after it is due',
  );
}
