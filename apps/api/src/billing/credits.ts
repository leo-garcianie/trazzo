import { sql } from 'kysely';
import type { Tx } from '../database/schema.js';

/** The credits of the current month. Needs the service role. */
export async function readCredits(tx: Tx, workspaceId: string) {
  return tx
    .selectFrom('app.subscriptions as s')
    .leftJoin('app.credit_entries as c', (join) =>
      join
        .onRef('c.workspace_id', '=', 's.workspace_id')
        .onRef('c.period_start', '=', 's.current_period_start'),
    )
    .where('s.workspace_id', '=', workspaceId)
    .groupBy('s.workspace_id')
    .select([
      's.plan',
      's.current_period_end as renewsOn',
      sql<number>`coalesce(sum(c.amount), 0)::int`.as('left'),
      sql<number>`coalesce(sum(c.amount) filter (where c.kind = 'grant'), 0)::int`.as(
        'granted',
      ),
    ])
    .executeTakeFirstOrThrow();
}
