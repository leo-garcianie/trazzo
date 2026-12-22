import type { MemberRole } from '@trazzo/contracts';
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
};

/** Adds an entry in the same transaction as the change it tells about. */
export async function recordActivity<T extends keyof Events>(
  tx: Tx,
  where: { workspaceId: string; profileId: string },
  type: T,
  data: Events[T],
) {
  await tx
    .insertInto('app.activity_events')
    .values({
      workspace_id: where.workspaceId,
      type,
      actor_kind: 'person',
      actor_profile_id: where.profileId,
      data,
    })
    .execute();
}
