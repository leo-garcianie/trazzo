import { sql } from 'kysely';
import type { DatabaseService } from '../database/database.service.js';
import type { Payments } from './payments.js';

/** Charges for the people there are, and ends what nobody uses. */
export async function syncPayments(
  database: DatabaseService,
  payments: Payments,
) {
  if (!payments.ready) return;
  const service = { role: 'app_service' } as const;
  // One that fails does not stop the rest. The next time it is tried again.
  const errors: unknown[] = [];
  const attempt = (run: () => Promise<unknown>) =>
    run().catch((error: unknown) => errors.push(error));

  const cancellations = await database.actAs(service, (tx) =>
    tx
      .selectFrom('app.stripe_cancellations')
      .select('stripe_subscription_id as id')
      .execute(),
  );
  for (const { id } of cancellations) {
    await attempt(async () => {
      await payments.cancel(id);
      await database.actAs(service, (tx) =>
        tx
          .deleteFrom('app.stripe_cancellations')
          .where('stripe_subscription_id', '=', id)
          .execute(),
      );
    });
  }

  const changed = await database.actAs(service, (tx) =>
    tx
      .selectFrom('app.subscriptions as s')
      .innerJoin('app.memberships as m', 'm.workspace_id', 's.workspace_id')
      .where('s.stripe_subscription_id', 'is not', null)
      .groupBy('s.workspace_id')
      .having(sql<boolean>`count(*) <> s.seats`)
      .select([
        's.workspace_id',
        's.stripe_subscription_id as id',
        sql<number>`count(*)::int`.as('people'),
      ])
      .execute(),
  );
  for (const { workspace_id, id, people } of changed) {
    await attempt(async () => {
      await payments.setSeats(id!, people);
      await database.actAs(service, (tx) =>
        tx
          .updateTable('app.subscriptions')
          .set({ seats: people })
          .where('workspace_id', '=', workspace_id)
          .where('stripe_subscription_id', '=', id)
          .execute(),
      );
    });
  }
  if (errors.length > 0) {
    throw new AggregateError(errors, 'Stripe did not take some changes');
  }
}
