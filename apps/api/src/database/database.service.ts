import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { sql, type Kysely, type Transaction } from 'kysely';
import type { Session } from '../access/session.js';
import { IDENTITY } from './quick-dialect.js';
import type { Database } from './schema.js';

export const KYSELY = Symbol('KYSELY');

/** On whose behalf a transaction runs. See docs/data-model.md. */
export type Identity =
  | { role: 'app_service' }
  | { role: 'app_member'; profileId: string }
  | { role: 'app_client'; linkId: string; clientId: string };

const SETTINGS: Record<string, string> = {
  // The same as "set local role".
  role: 'role',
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

  /** A person who only reads: it is quicker, and PostgreSQL makes sure. */
  read<T>(
    { profileId }: Session,
    run: (tx: Transaction<Database>) => Promise<T>,
  ): Promise<T> {
    return this.actAs({ role: 'app_member', profileId }, run, 'read only');
  }

  actAs<T>(
    { role, ...ids }: Identity,
    run: (tx: Transaction<Database>) => Promise<T>,
    mode: 'read only' | 'read write' = 'read write',
  ): Promise<T> {
    const transaction = this.db.transaction().setAccessMode(mode);
    return transaction.execute(async (tx) => {
      // All of it lasts until the transaction ends, so a pooled connection
      // never carries someone's identity into the next request. In one query,
      // because every request does this first.
      const settings = Object.entries({ ...ids, role }).map(
        ([key, value]) => sql`${SETTINGS[key]}, ${value}, true)`,
      );
      const and = sql`, set_config(`;
      await sql`${sql.raw(IDENTITY)}${sql.join(settings, and)}`.execute(tx);
      return run(tx);
    });
  }

  onApplicationShutdown() {
    return this.db.destroy();
  }
}
