import { sql, type UpdateObject } from 'kysely';
import type { Database, Tx } from '../database/schema.js';
import type { PaidPlan } from './payments.js';

/**
 * Leaves the workspace as its subscription says. It always gets the current
 * state, so it does not matter in which order the notices arrive or how many
 * times. Needs the service role.
 */
export async function applyPlan(tx: Tx, paid: PaidPlan) {
  if (!paid.workspaceId) return;
  const current = await tx
    .selectFrom('app.subscriptions')
    .where('workspace_id', '=', paid.workspaceId)
    .select(['plan', 'stripe_subscription_id', 'current_period_start'])
    .forUpdate()
    .executeTakeFirst();

  // Of a deleted workspace, or paid twice from two tabs.
  if (
    !current ||
    (current.stripe_subscription_id &&
      current.stripe_subscription_id !== paid.id)
  ) {
    if (paid.status === 'active' || paid.status === 'past_due') {
      await tx
        .insertInto('app.stripe_cancellations')
        .values({ stripe_subscription_id: paid.id })
        .onConflict((conflict) => conflict.doNothing())
        .execute();
    }
    return;
  }

  const save = (values: UpdateObject<Database, 'app.subscriptions'>) =>
    tx
      .updateTable('app.subscriptions')
      .set({ ...values, updated_at: sql<Date>`now()` })
      .where('workspace_id', '=', paid.workspaceId)
      .execute();

  const started = current.stripe_subscription_id !== null;
  if (paid.status === 'ended') {
    if (!started) return;
    await save({
      plan: 'free',
      status: 'active',
      stripe_subscription_id: null,
      cancel_at_period_end: false,
      seats: 1,
    });
    // There is only room for one person: nobody else can come in.
    await tx
      .updateTable('app.invitations')
      .set({ revoked_at: sql<Date>`now()` })
      .where('workspace_id', '=', paid.workspaceId)
      .where('accepted_at', 'is', null)
      .where('revoked_at', 'is', null)
      .execute();
    await sql`select app.start_credit_period(${paid.workspaceId},
      current_date, (current_date + interval '1 month')::date)`.execute(tx);
    return;
  }

  if (!started && !(paid.status === 'active' && paid.paid)) return;
  await save({
    plan: 'team',
    status: paid.status === 'past_due' ? 'past_due' : 'active',
    stripe_customer_id: paid.customerId,
    stripe_subscription_id: paid.id,
    cancel_at_period_end: paid.ending,
    seats: paid.seats,
  });
  // The credits of the month come when it is paid, not when it begins.
  if (paid.paid && (!started || paid.startsOn > current.current_period_start)) {
    await sql`select app.start_credit_period(${paid.workspaceId},
      ${paid.startsOn}, ${paid.endsOn})`.execute(tx);
  }
}
