import { sql } from 'kysely';
import type { DatabaseService } from '../database/database.service.js';

/** Starts the new month of the free workspaces whose month is over. */
export async function renewFreeCredits(database: DatabaseService) {
  await database.actAs({ role: 'app_service' }, (tx) =>
    sql`select app.renew_free_credits()`.execute(tx),
  );
}
