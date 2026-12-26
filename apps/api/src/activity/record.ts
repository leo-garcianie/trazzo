import type { MemberRole, PieceStatus } from '@trazzo/contracts';
import type { Tx } from '../database/schema.js';

/**
 * What can happen, and what each entry keeps. Every member can read them and
 * nobody can change them, so they never hold emails, amounts or content.
 */
type Events = {
  'workspace.created': Record<string, never>;
  'workspace.renamed': { from: string; to: string };
  'member.joined': { role: MemberRole };
  'member.left': Record<string, never>;
  'member.removed': { profileId: string };
  'member.role_changed': {
    profileId: string;
    from: MemberRole;
    to: MemberRole;
  };
  'project.created': Record<string, never>;
  'project.updated': { fields: string[] };
  'project.archived': Record<string, never>;
  'project.restored': Record<string, never>;
  'project.deleted': Record<string, never>;
  'piece.created': Record<string, never>;
  'piece.updated': { fields: string[] };
  'piece.moved': { from: PieceStatus; to: PieceStatus };
  'piece.deleted': Record<string, never>;
  'piece.restored': Record<string, never>;
  'document.updated': Record<string, never>;
  'asset.created': { assetId: string };
  'asset.version_added': { assetId: string };
  'asset.deleted': { assetId: string };
  'share_link.created': Record<string, never>;
  'share_link.revoked': Record<string, never>;
  'comment.created': { threadId: string };
  // The variation, or null for a text.
  'review.approved': { assetId: string | null };
  'review.changes_requested': { assetId: string | null };
};

/** Where something happened and who did it: a person, or a client. */
export type Where = {
  /** Trazzo IA did it, for this person. */
  byAi?: boolean;
  workspaceId: string;
  projectId?: string;
  pieceId?: string;
} & ({ profileId: string } | { clientId: string });

/** Adds an entry in the same transaction as the change it tells about. */
export async function recordActivity<T extends keyof Events>(
  tx: Tx,
  where: Where,
  type: T,
  data: Events[T],
) {
  const { id } = await tx
    .insertInto('app.activity_events')
    .values(entry(where, type, data))
    .returning('id')
    .executeTakeFirstOrThrow();
  return id;
}

/** The same thing in several places, with one query. */
export function recordActivities<T extends keyof Events>(
  tx: Tx,
  places: Where[],
  type: T,
  data: Events[T],
) {
  return tx
    .insertInto('app.activity_events')
    .values(places.map((where) => entry(where, type, data)))
    .returning(['id', 'piece_id as pieceId'])
    .execute();
}

function entry<T extends keyof Events>(where: Where, type: T, data: Events[T]) {
  const actor =
    'clientId' in where
      ? ({ actor_kind: 'client', actor_client_id: where.clientId } as const)
      : ({
          actor_kind: where.byAi ? 'ai' : 'person',
          actor_profile_id: where.profileId,
        } as const);
  return {
    workspace_id: where.workspaceId,
    project_id: where.projectId,
    piece_id: where.pieceId,
    type,
    ...actor,
    data,
  };
}
