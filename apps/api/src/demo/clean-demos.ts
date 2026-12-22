import { sql } from 'kysely';
import type { DatabaseService } from '../database/database.service.js';

/** Deletes the copies whose 24 hours are over, and their visitors. */
export async function cleanDemos(database: DatabaseService) {
  await database.actAs({ role: 'app_service' }, (tx) =>
    sql`select app.clean_demos()`.execute(tx),
  );
}
