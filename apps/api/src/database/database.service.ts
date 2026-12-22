import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { sql, type Kysely, type Transaction } from 'kysely';
import type { Database } from './schema.js';

export const KYSELY = Symbol('KYSELY');

/** On whose behalf a transaction runs. See docs/data-model.md. */
export type Identity =
  | { role: 'app_service' }
  | { role: 'app_member'; profileId: string }
  | { role: 'app_client'; linkId: string; clientId: string };

const SETTINGS = {
  profileId: 'app.profile_id',
  linkId: 'app.share_link_id',
  clientId: 'app.client_id',
};

/**
 * The only way to reach the database. There is no method without an identity,
 * so PostgreSQL applies the row permissions to every query.
 */
@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  constructor(@Inject(KYSELY) private readonly db: Kysely<Database>) {}

  actAs<T>(
    { role, ...ids }: Identity,
    run: (tx: Transaction<Database>) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction().execute(async (tx) => {
      // Both last until the transaction ends, so a pooled connection never
      // carries someone's identity into the next request.
      for (const [key, value] of Object.entries(ids)) {
        const setting = SETTINGS[key as keyof typeof SETTINGS];
        await sql`select set_config(${setting}, ${value}, true)`.execute(tx);
      }
      await sql`set local role ${sql.id(role)}`.execute(tx);
      return run(tx);
    });
  }

  onApplicationShutdown() {
    return this.db.destroy();
  }
}
