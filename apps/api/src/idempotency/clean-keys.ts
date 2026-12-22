import { sql } from 'kysely';
import type { DatabaseService } from '../database/database.service.js';

/** Forgets the answers saved more than a day ago. */
export async function cleanIdempotencyKeys(database: DatabaseService) {
  await database.actAs({ role: 'app_service' }, (tx) =>
    tx
      .deleteFrom('app.idempotency_keys')
      .where('created_at', '<', sql<Date>`now() - interval '1 day'`)
      .execute(),
  );
}
