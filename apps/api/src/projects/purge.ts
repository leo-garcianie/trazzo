import { sql } from 'kysely';
import type { DatabaseService } from '../database/database.service.js';

/** Deletes for good what was deleted more than 30 days ago. */
export async function purgeDeleted(database: DatabaseService) {
  const limit = sql<Date>`now() - interval '30 days'`;
  await database.actAs({ role: 'app_service' }, async (tx) => {
    await tx
      .deleteFrom('app.projects')
      .where('deleted_at', '<', limit)
      .execute();
    await tx.deleteFrom('app.pieces').where('deleted_at', '<', limit).execute();
  });
}
