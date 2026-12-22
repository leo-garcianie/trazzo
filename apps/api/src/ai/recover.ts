import { sql } from 'kysely';
import type { DatabaseService } from '../database/database.service.js';
import { closeRequest } from './ledger.js';

/**
 * Closes what a process left halfway when it died, and gives the credits
 * back. No answer takes this long.
 */
export async function recoverAnswers(database: DatabaseService) {
  const service = { role: 'app_service' } as const;
  const stuck = await database.actAs(service, (tx) =>
    tx
      .selectFrom('app.ai_requests')
      .where('finished_at', 'is', null)
      .where('kind', '<>', 'image')
      .where('created_at', '<', sql<Date>`now() - interval '15 minutes'`)
      .select('id')
      .execute(),
  );
  for (const { id } of stuck) {
    await database.actAs(service, async (tx) => {
      await closeRequest(tx, id, {
        status: 'failed',
        credits: 0,
        error: 'ai.interrupted',
      });
      await tx
        .updateTable('app.ai_messages')
        .set({ status: 'stopped' })
        .where('ai_request_id', '=', id)
        .where('status', '=', 'streaming')
        .execute();
    });
  }
}
