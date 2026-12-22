import Stripe from 'stripe';
import { Payments, type Checkout, type PaidPlan } from './payments.js';

type Options = {
  secretKey: string;
  webhookSecret: string;
  /** The monthly price of one person. */
  priceId: string;
  config?: ConstructorParameters<typeof Stripe>[1];
};

export class StripePayments extends Payments {
  readonly ready = true;
  private readonly stripe;

  constructor(private readonly options: Options) {
    super();
    this.stripe = new Stripe(options.secretKey, {
      timeout: 10_000,
      ...options.config,
    });
  }

  async checkout(checkout: Checkout) {
    const { workspaceId, seats, customerId, email } = checkout;
    const { url } = await this.stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: this.options.priceId, quantity: seats }],
      ...(customerId ? { customer: customerId } : { customer_email: email }),
      subscription_data: { metadata: { workspaceId } },
      success_url: checkout.successUrl,
      cancel_url: checkout.cancelUrl,
    });
    return url!;
  }

  async portal(customerId: string, returnUrl: string) {
    const { url } = await this.stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });
    return url;
  }

  async find(id: string) {
    const subscription = await this.stripe.subscriptions.retrieve(id, {
      expand: ['latest_invoice'],
    });
    return toPaidPlan(subscription);
  }

  async setEnding(id: string, ending: boolean) {
    await this.stripe.subscriptions.update(id, {
      cancel_at_period_end: ending,
    });
  }

  async setSeats(id: string, seats: number) {
    const { items } = await this.stripe.subscriptions.retrieve(id);
    // What is left of the month is added to the next payment.
    await this.stripe.subscriptions.update(id, {
      items: [{ id: items.data[0].id, quantity: seats }],
      proration_behavior: 'create_prorations',
    });
  }

  async cancel(id: string) {
    const { status } = await this.stripe.subscriptions.retrieve(id);
    if (status === 'canceled' || status === 'incomplete_expired') return;
    await this.stripe.subscriptions.cancel(id);
  }

  readNotice(body: Buffer, signature: string) {
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(
        body,
        signature,
        this.options.webhookSecret,
      );
    } catch (error) {
      if (error instanceof Stripe.errors.StripeSignatureVerificationError) {
        return null;
      }
      throw error;
    }
    return { id: event.id, type: event.type, subscriptionId: subject(event) };
  }
}

/** The subscription an event is about. Null for the ones we do not use. */
function subject(event: Stripe.Event) {
  switch (event.type) {
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      return event.data.object.id;
    case 'invoice.paid':
    case 'invoice.payment_failed': {
      const { parent } = event.data.object;
      return idOf(parent?.subscription_details?.subscription);
    }
    default:
      return null;
  }
}

function toPaidPlan(subscription: Stripe.Subscription): PaidPlan {
  const [item] = subscription.items.data;
  const invoice = subscription.latest_invoice;
  return {
    id: subscription.id,
    customerId: idOf(subscription.customer)!,
    workspaceId: subscription.metadata.workspaceId ?? null,
    status: toStatus(subscription.status),
    paid: typeof invoice === 'object' && invoice?.status === 'paid',
    ending:
      subscription.cancel_at_period_end || subscription.cancel_at !== null,
    seats: item.quantity ?? 1,
    startsOn: toDate(item.current_period_start),
    endsOn: toDate(item.current_period_end),
  };
}

function toStatus(status: Stripe.Subscription.Status): PaidPlan['status'] {
  switch (status) {
    case 'active':
    case 'trialing':
      return 'active';
    case 'past_due':
      return 'past_due';
    case 'canceled':
    case 'unpaid':
    case 'incomplete_expired':
      return 'ended';
    default:
      return 'waiting';
  }
}

function idOf(value: string | { id: string } | null | undefined) {
  return typeof value === 'string' ? value : (value?.id ?? null);
}

function toDate(seconds: number) {
  return new Date(seconds * 1000).toISOString().slice(0, 10);
}
