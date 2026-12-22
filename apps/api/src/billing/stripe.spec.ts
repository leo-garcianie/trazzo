import Stripe from 'stripe';
import { StripePayments } from './stripe.js';

const SECRET = 'whsec_test';
const subscription = {
  id: 'sub_1',
  object: 'subscription',
  customer: 'cus_1',
  metadata: { workspaceId: 'w1' },
  status: 'active',
  cancel_at: null,
  cancel_at_period_end: false,
  latest_invoice: { id: 'in_1', status: 'paid' },
  items: {
    data: [
      {
        id: 'si_1',
        quantity: 3,
        current_period_start: Date.UTC(2027, 0, 5, 10) / 1000,
        current_period_end: Date.UTC(2027, 1, 5, 10) / 1000,
      },
    ],
  },
};

/** Stripe, with a recorded answer instead of the network. */
function stripeWith(answer: object) {
  const sent: string[] = [];
  const payments = new StripePayments({
    secretKey: 'sk_test_1',
    webhookSecret: SECRET,
    priceId: 'price_1',
    config: {
      maxNetworkRetries: 0,
      httpClient: Stripe.createFetchHttpClient(
        (url: string | URL | Request, init?: RequestInit) => {
          const { pathname } = new URL(url as string);
          const body = decodeURIComponent((init?.body as string) ?? '');
          sent.push(`${init?.method} ${pathname} ${body}`.trim());
          return Promise.resolve(Response.json(answer));
        },
      ),
    },
  });
  return { payments, sent };
}

describe('StripePayments', () => {
  it('reads a subscription', async () => {
    const { payments } = stripeWith(subscription);
    expect(await payments.find('sub_1')).toEqual({
      id: 'sub_1',
      customerId: 'cus_1',
      workspaceId: 'w1',
      status: 'active',
      paid: true,
      ending: false,
      seats: 3,
      startsOn: '2027-01-05',
      endsOn: '2027-02-05',
    });
  });

  it('tells the states apart', async () => {
    const find = (changes: object) =>
      stripeWith({ ...subscription, ...changes }).payments.find('sub_1');
    expect(await find({ status: 'incomplete' })).toMatchObject({
      status: 'waiting',
    });
    expect(await find({ status: 'unpaid' })).toMatchObject({ status: 'ended' });
    expect(await find({ cancel_at: 1 })).toMatchObject({ ending: true });
    expect(await find({ latest_invoice: { status: 'open' } })).toMatchObject({
      paid: false,
    });
  });

  it('asks for a payment per person', async () => {
    const { payments, sent } = stripeWith({ url: 'https://stripe.test' });
    const checkout = { workspaceId: 'w1', seats: 3, customerId: null };
    const urls = { successUrl: 'https://a.test', cancelUrl: 'https://b.test' };
    expect(await payments.checkout({ ...checkout, ...urls })).toBe(
      'https://stripe.test',
    );
    expect(sent[0]).toContain('POST /v1/checkout/sessions');
    expect(sent[0]).toContain('line_items[0][quantity]=3');
    expect(sent[0]).toContain('subscription_data[metadata][workspaceId]=w1');
  });

  it('changes people and cancels only once', async () => {
    const live = stripeWith(subscription);
    await live.payments.setSeats('sub_1', 4);
    expect(live.sent[1]).toContain('items[0][id]=si_1&items[0][quantity]=4');
    await live.payments.cancel('sub_1');
    expect(live.sent.at(-1)).toMatch(/^DELETE/);
    const ended = stripeWith({ ...subscription, status: 'canceled' });
    await ended.payments.cancel('sub_1');
    expect(ended.sent).toHaveLength(1);
  });

  it('only believes signed notices', () => {
    const { payments } = stripeWith({});
    const read = (type: string, object: object, secret = SECRET) => {
      const payload = JSON.stringify({
        id: 'evt_1',
        object: 'event',
        type,
        data: { object },
      });
      const header = Stripe.webhooks.generateTestHeaderString({
        payload,
        secret,
      });
      return payments.readNotice(Buffer.from(payload), header);
    };
    const updated = 'customer.subscription.updated';
    expect(read(updated, subscription)).toEqual({
      id: 'evt_1',
      type: updated,
      subscriptionId: 'sub_1',
    });
    const parent = { subscription_details: { subscription: 'sub_1' } };
    expect(read('invoice.paid', { parent })?.subscriptionId).toBe('sub_1');
    expect(read('charge.refunded', {})?.subscriptionId).toBeNull();
    expect(read(updated, subscription, 'whsec_other')).toBeNull();
  });
});
