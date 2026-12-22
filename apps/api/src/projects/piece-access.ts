import type { MemberRole } from '@trazzo/contracts';
import { recordActivity } from '../activity/record.js';
import type { Tx } from '../database/schema.js';
import { notFound } from '../workspaces/roles.js';
import { editableProject, readableProject } from './project-access.js';

export type LockedPiece = Awaited<ReturnType<typeof lockPiece>>;

/** The piece and its project, if the person has the role. */
export async function readablePiece(
  tx: Tx,
  id: string,
  profileId: string,
  least: MemberRole = 'viewer',
) {
  const piece = await tx
    .selectFrom('app.pieces')
    .where('id', '=', id)
    .where('deleted_at', 'is', null)
    .select(COLUMNS)
    .executeTakeFirst();
  if (!piece) throw notFound('Piece');
  const project = await readableProject(tx, piece.project_id, profileId, least);
  return { piece, project, where: whereOf(piece, project, profileId) };
}

/** To change it: nobody else can until the transaction ends. */
export async function editablePiece(
  tx: Tx,
  id: string,
  profileId: string,
  { evenDeleted = false } = {},
) {
  const piece = await lockPiece(tx, id);
  const project = await editableProject(tx, piece.project_id, profileId);
  if (piece.deleted_at && !evenDeleted) throw notFound('Piece');
  return { piece, project, where: whereOf(piece, project, profileId) };
}

const COLUMNS = [
  'id',
  'project_id',
  'kind',
  'status',
  'position',
  'assignee_id',
  'starts_on',
  'due_on',
  'revision',
  'created_by',
  'delivered_at',
  'deleted_at',
] as const;

export async function lockPiece(tx: Tx, id: string) {
  const query = tx
    .selectFrom('app.pieces')
    .where('id', '=', id)
    .select(COLUMNS);
  // Viewers cannot lock it, so read it anyway: the role check comes next and
  // explains it better than "not found".
  const piece =
    (await query.forUpdate().executeTakeFirst()) ??
    (await query.executeTakeFirst());
  if (!piece) throw notFound('Piece');
  return piece;
}

function whereOf(
  piece: { id: string },
  project: { id: string; workspaceId: string },
  profileId: string,
): Parameters<typeof recordActivity>[1] {
  return {
    workspaceId: project.workspaceId,
    profileId,
    projectId: project.id,
    pieceId: piece.id,
  };
}
