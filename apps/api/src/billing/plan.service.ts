import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { StripePage, WorkspacePlan } from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Session } from '../access/session.js';
import type { Env } from '../config/env.js';
import { DatabaseService } from '../database/database.service.js';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { requireRole } from '../workspaces/roles.js';
import { applyPlan } from './apply-plan.js';
import { Payments } from './payments.js';

@Injectable()
export class PlanService {
  private readonly webUrl: string;

  constructor(
    private readonly database: DatabaseService,
    private readonly payments: Payments,
    config: ConfigService<Env, true>,
  ) {
    this.webUrl = config.get('WEB_URL', { infer: true });
  }

  async get(session: Session, workspaceId: string): Promise<WorkspacePlan> {
    const row = await this.read(session, workspaceId);
    return {
      plan: row.plan,
      status: row.status === 'past_due' ? 'past_due' : 'active',
      seats: row.seats,
      renewsOn: row.current_period_end,
      ending: row.cancel_at_period_end,
      hasReceipts: row.stripe_customer_id !== null,
    };
  }

  /** Only starts it: the plan changes when Stripe says it was paid. */
  async checkout(session: Session, workspaceId: string): Promise<StripePage> {
    const row = await this.read(session, workspaceId);
    if (row.plan === 'team') {
      throw conflict('plan.already_team', 'The workspace is already in Team');
    }
    const page = this.page(workspaceId);
    const url = await this.payments.checkout({
      workspaceId,
      seats: row.people,
      customerId: row.stripe_customer_id,
      email: session.email,
      successUrl: `${page}?checkout=done`,
      cancelUrl: page,
    });
    return { url };
  }

  async portal(session: Session, workspaceId: string): Promise<StripePage> {
    const { stripe_customer_id } = await this.read(session, workspaceId);
    if (!stripe_customer_id) {
      throw conflict('plan.no_receipts', 'Nothing has been paid yet');
    }
    const page = this.page(workspaceId);
    return { url: await this.payments.portal(stripe_customer_id, page) };
  }

  /** To Free at the end of the month, or to stay in Team after all. */
  async setEnding(session: Session, workspaceId: string, ending: boolean) {
    const { stripe_subscription_id: id } = await this.read(
      session,
      workspaceId,
    );
    if (!id) {
      throw conflict('plan.already_free', 'The workspace is already in Free');
    }
    await this.payments.setEnding(id, ending);
    const paid = await this.payments.find(id);
    await this.asService((tx) => applyPlan(tx, paid));
    return this.get(session, workspaceId);
  }

  async notice(body: Buffer | undefined, signature: string | undefined) {
    const notice =
      body && signature ? this.payments.readNotice(body, signature) : null;
    if (!notice) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        'webhook.bad_signature',
        'Not signed by Stripe',
      );
    }
    const { id, type, subscriptionId } = notice;
    if (!subscriptionId) return;
    // All or nothing: if something fails, Stripe sends it again.
    await this.asService(async (tx) => {
      const isNew = await tx
        .insertInto('app.stripe_events')
        .values({ id, type })
        .onConflict((conflict) => conflict.doNothing())
        .returning('id')
        .executeTakeFirst();
      if (!isNew) return;
      // One at a time, so an older answer cannot overwrite a newer one.
      await sql`select pg_advisory_xact_lock(hashtextextended(${`stripe:${subscriptionId}`}, 0))`.execute(
        tx,
      );
      await applyPlan(tx, await this.payments.find(subscriptionId));
    });
  }

  private read(session: Session, workspaceId: string) {
    const { profileId } = session;
    return this.database.actAs(
      { role: 'app_member', profileId },
      async (tx) => {
        await requireRole(tx, workspaceId, profileId, 'owner');
        return tx
          .selectFrom('app.subscriptions as s')
          .where('s.workspace_id', '=', workspaceId)
          .selectAll('s')
          .select((eb) =>
            eb
              .selectFrom('app.memberships as m')
              .whereRef('m.workspace_id', '=', 's.workspace_id')
              .select(sql<number>`count(*)::int`.as('people'))
              .$asScalar()
              .$notNull()
              .as('people'),
          )
          .executeTakeFirstOrThrow();
      },
    );
  }

  private page(workspaceId: string) {
    return `${this.webUrl}/w/${workspaceId}/settings/plan`;
  }

  private asService<T>(run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_service' }, run);
  }
}

function conflict(code: string, message: string) {
  return new AppError(HttpStatus.CONFLICT, code, message);
}
