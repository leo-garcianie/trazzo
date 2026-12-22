import { sql } from 'kysely';
import type { DatabaseService } from '../database/database.service.js';
import type { FileStorage } from './file-storage.js';

const BATCH = 500;

/** Removes from storage what nobody uses anymore. */
export async function cleanFiles(
  database: DatabaseService,
  storage: FileStorage,
) {
  const service = { role: 'app_service' } as const;
  await database.actAs(service, (tx) =>
    tx
      .deleteFrom('app.files')
      .where('status', '<>', 'ready')
      .where('created_at', '<', sql<Date>`now() - interval '1 day'`)
      .execute(),
  );
  for (;;) {
    const rows = await database.actAs(service, (tx) =>
      tx
        .selectFrom('app.deleted_files')
        .select('storage_path')
        .limit(BATCH)
        .execute(),
    );
    if (rows.length === 0) return;
    const paths = rows.map(({ storage_path }) => storage_path);
    // First the files: if this fails, the list is still there to try again.
    await storage.remove(paths);
    await database.actAs(service, (tx) =>
      tx
        .deleteFrom('app.deleted_files')
        .where('storage_path', 'in', paths)
        .execute(),
    );
  }
}
