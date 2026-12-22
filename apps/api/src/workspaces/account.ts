import { localeSchema, type MemberRole } from '@trazzo/contracts';
import { sql } from 'kysely';
import { sessionRequired, type Session } from '../access/session.js';
import { recordActivity } from '../activity/record.js';
import type { Tx } from '../database/schema.js';

const MAX_WORKSPACE_NAME = 80;
const MAX_PERSON_NAME = 120;

/**
 * The profile of whoever is calling. The first visit creates it, with a
 * workspace. Routes that need a profile to exist start here.
 */
export async function openAccount(tx: Tx, session: Session) {
  const { profileId } = session;
  const fullName = nameFrom(session);
  const created = await tx
    .insertInto('app.profiles')
    .values({
      id: profileId,
      full_name: fullName,
      locale: localeSchema.catch('es').parse(session.metadata.locale),
    })
    // Two tabs may arrive at once: only one of them creates the workspace.
    .onConflict((conflict) => conflict.column('id').doNothing())
    .returning('id')
    .executeTakeFirst();
  if (created) {
    await createWorkspace(tx, profileId, fullName.slice(0, MAX_WORKSPACE_NAME));
  }

  const profile = await tx
    .selectFrom('app.profiles')
    .where('id', '=', profileId)
    // A deleted account may still hold a session that has not expired.
    .where('deleted_at', 'is', null)
    .select([
      'id',
      'full_name as fullName',
      'job_title as jobTitle',
      'locale',
      'timezone',
    ])
    .executeTakeFirst();
  if (!profile) throw sessionRequired();
  return profile;
}

/** With its owner and the free plan. Returns the id. */
export async function createWorkspace(tx: Tx, profileId: string, name: string) {
  const { rows } = await sql<{
    id: string;
  }>`select app.create_workspace(${name}) as id`.execute(tx);
  const [{ id: workspaceId }] = rows;
  await recordActivity(tx, { workspaceId, profileId }, 'workspace.created', {});
  return workspaceId;
}

export function myWorkspaces(tx: Tx, { profileId }: Session) {
  return tx
    .selectFrom('app.memberships as m')
    .innerJoin('app.workspaces as w', 'w.id', 'm.workspace_id')
    .where('m.profile_id', '=', profileId)
    .select([
      'w.id',
      'w.name',
      'w.currency',
      sql<MemberRole>`app.effective_role(m.role, w.id)`.as('role'),
    ]);
}

function nameFrom({ metadata, email }: Session) {
  const options = [metadata.full_name, metadata.name, email?.split('@')[0]];
  const name = options.find(
    (option): option is string =>
      typeof option === 'string' && option.trim() !== '',
  );
  return (name ?? 'Trazzo').trim().slice(0, MAX_PERSON_NAME);
}
