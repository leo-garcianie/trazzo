import { Injectable } from '@nestjs/common';
import { localeSchema, type Me } from '@trazzo/contracts';
import { sql } from 'kysely';
import { sessionRequired, type Session } from '../access/session.js';
import { DatabaseService } from '../database/database.service.js';

const MAX_WORKSPACE_NAME = 80;
const MAX_PERSON_NAME = 120;

@Injectable()
export class WorkspacesService {
  constructor(private readonly database: DatabaseService) {}

  /** The profile and workspaces. The first visit creates both. */
  getMe(session: Session): Promise<Me> {
    const { profileId } = session;
    return this.database.actAs(
      { role: 'app_member', profileId },
      async (tx) => {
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
          const name = fullName.slice(0, MAX_WORKSPACE_NAME);
          await sql`select app.create_workspace(${name})`.execute(tx);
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

        const workspaces = await tx
          .selectFrom('app.memberships as m')
          .innerJoin('app.workspaces as w', 'w.id', 'm.workspace_id')
          .where('m.profile_id', '=', profileId)
          .orderBy('w.created_at')
          .orderBy('w.id')
          .select(['w.id', 'w.name', 'w.currency', 'm.role'])
          .execute();
        return { profile, workspaces };
      },
    );
  }
}

function nameFrom({ metadata, email }: Session) {
  const options = [metadata.full_name, metadata.name, email?.split('@')[0]];
  const name = options.find(
    (option): option is string =>
      typeof option === 'string' && option.trim() !== '',
  );
  return (name ?? 'Trazzo').trim().slice(0, MAX_PERSON_NAME);
}
