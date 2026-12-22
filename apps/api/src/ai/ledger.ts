import { HttpStatus } from '@nestjs/common';
import { sql } from 'kysely';
import { readCredits } from '../billing/credits.js';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';

type NewRequest = {
  workspaceId: string;
  projectId: string;
  profileId: string;
  kind: 'chat' | 'text' | 'image';
  input: Record<string, unknown>;
  /** The most it can cost. What is not used comes back at the end. */
  credits: number;
  usd: number;
};

/**
 * Takes the credits and a part of the daily budget before calling a provider.
 * Needs the service role: nobody else writes here.
 */
export async function openRequest(
  tx: Tx,
  request: NewRequest,
  dailyBudgetUsd: number,
): Promise<string> {
  const { workspaceId, credits, usd } = request;
  // One at a time per workspace: two requests cannot spend the same credits.
  const { period } = await tx
    .selectFrom('app.subscriptions')
    .where('workspace_id', '=', workspaceId)
    .select('current_period_start as period')
    .forUpdate()
    .executeTakeFirstOrThrow();
  const { left, renewsOn } = await readCredits(tx, workspaceId);
  if (left < credits) {
    throw new AppError(
      HttpStatus.PAYMENT_REQUIRED,
      'credits.not_enough',
      'There are not enough credits',
      { needed: credits, left, renewsOn },
    );
  }

  await tx
    .insertInto('app.ai_daily_spend')
    .values({ day: TODAY })
    .onConflict((conflict) => conflict.column('day').doNothing())
    .execute();
  const reserved = await tx
    .updateTable('app.ai_daily_spend')
    .set({ spent_usd: sql<string>`spent_usd + ${usd}::numeric` })
    .where('day', '=', TODAY)
    .where(sql<boolean>`spent_usd + ${usd}::numeric <= ${dailyBudgetUsd}`)
    .returning('day')
    .executeTakeFirst();
  if (!reserved) {
    throw new AppError(
      HttpStatus.TOO_MANY_REQUESTS,
      'ai.daily_limit',
      'Trazzo has spent its AI budget of the day',
    );
  }

  const { id } = await tx
    .insertInto('app.ai_requests')
    .values({
      workspace_id: workspaceId,
      project_id: request.projectId,
      profile_id: request.profileId,
      kind: request.kind,
      status: request.kind === 'image' ? 'queued' : 'running',
      input: request.input,
      cost_usd: usd,
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  await tx
    .insertInto('app.credit_entries')
    .values({
      workspace_id: workspaceId,
      period_start: period,
      kind: 'usage',
      amount: -credits,
      ai_request_id: id,
    })
    .execute();
  return id;
}

type Outcome = {
  status: 'done' | 'partial' | 'failed';
  credits: number;
  /** Without it, what was reserved counts as spent. */
  usd?: number;
  error?: string;
};

/**
 * Writes down what it really cost and gives back the rest. Closing it again
 * does nothing. Returns the credits it used, or null if it was closed.
 */
export async function closeRequest(
  tx: Tx,
  id: string,
  { status, credits, usd, error }: Outcome,
): Promise<number | null> {
  const open = await tx
    .selectFrom('app.ai_requests')
    .where('id', '=', id)
    .where('finished_at', 'is', null)
    .select([
      'cost_usd as reserved',
      sql<string>`(created_at at time zone 'utc')::date`.as('day'),
    ])
    .forUpdate()
    .executeTakeFirst();
  if (!open) return null;

  const spent = usd ?? Number(open.reserved);
  await tx
    .updateTable('app.ai_requests')
    .set({
      status,
      error,
      cost_usd: spent,
      finished_at: sql<Date>`now()`,
    })
    .where('id', '=', id)
    .execute();
  await tx
    .updateTable('app.ai_daily_spend')
    .set({
      spent_usd: sql<string>`greatest(spent_usd + ${spent}::numeric - ${open.reserved}::numeric, 0)`,
    })
    .where('day', '=', open.day)
    .execute();

  const charge = await tx
    .selectFrom('app.credit_entries')
    .where('ai_request_id', '=', id)
    .where('kind', '=', 'usage')
    .select(['workspace_id', 'period_start', 'amount'])
    .executeTakeFirstOrThrow();
  const used = Math.min(credits, -charge.amount);
  const refund = -charge.amount - used;
  if (refund > 0) {
    await tx
      .insertInto('app.credit_entries')
      .values({ ...charge, kind: 'refund', amount: refund, ai_request_id: id })
      .execute();
  }
  return used;
}

const TODAY = sql<string>`(now() at time zone 'utc')::date`;
