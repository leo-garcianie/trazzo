import {
  Payments,
  type Checkout,
  type PaidPlan,
} from './../src/billing/payments.js';

/** Stripe, as far as the app can tell. The test changes `plans` at will. */
export class FakePayments extends Payments {
  ready = true;
  readonly checkouts: Checkout[] = [];
  readonly plans = new Map<string, PaidPlan>();

  checkout(checkout: Checkout) {
    this.checkouts.push(checkout);
    return Promise.resolve('https://checkout.stripe.test/1');
  }

  portal(customerId: string) {
    return Promise.resolve(`https://billing.stripe.test/${customerId}`);
  }

  find(id: string) {
    const plan = this.plans.get(id);
    if (!plan) return Promise.reject(new Error('Stripe is down'));
    return Promise.resolve({ ...plan });
  }

  setEnding(id: string, ending: boolean) {
    return this.change(id, { ending });
  }

  setSeats(id: string, seats: number) {
    return this.change(id, { seats });
  }

  cancel(id: string) {
    return this.change(id, { status: 'ended' });
  }

  readNotice(body: Buffer, signature: string) {
    if (signature !== 'valid') return null;
    return JSON.parse(body.toString()) as ReturnType<Payments['readNotice']>;
  }

  private change(id: string, changes: Partial<PaidPlan>) {
    const plan = this.plans.get(id);
    if (!plan) return Promise.reject(new Error('Stripe is down'));
    Object.assign(plan, changes);
    return Promise.resolve();
  }
}
