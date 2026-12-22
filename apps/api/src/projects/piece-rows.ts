import type { MemberRole, Piece } from '@trazzo/contracts';
import type { Session } from '../access/session.js';
import type { Tx } from '../database/schema.js';
import { notFound, requireRole } from '../workspaces/roles.js';
import { toPerson } from './person.js';
import { readableProject } from './project-access.js';

export function pieceRows(tx: Tx) {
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

export function toPiece(row: PieceRow, role: MemberRole): Piece {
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

export async function readPiece(tx: Tx, { profileId }: Session, id: string) {
  const row = await pieceRows(tx)
    .where('p.id', '=', id)
    .where('p.deleted_at', 'is', null)
    .executeTakeFirst();
  if (!row) throw notFound('Piece');
  const project = await readableProject(tx, row.project_id, profileId);
  const role = await requireRole(tx, project.workspaceId, profileId, 'viewer');
  return toPiece(row, role);
}
