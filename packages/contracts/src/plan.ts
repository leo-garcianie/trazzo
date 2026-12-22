import { z } from 'zod';
import { planSchema } from './usage.js';

export const workspacePlanSchema = z.strictObject({
  plan: planSchema,
  // past_due: a payment failed. The plan stays while it is tried again.
  status: z.enum(['active', 'past_due']),
  // How many people are paid for.
  seats: z.int(),
  // The next payment, or the last day of the plan when it is ending.
  renewsOn: z.iso.date(),
  ending: z.boolean(),
  // Whether there is a card and receipts to see in Stripe.
  hasReceipts: z.boolean(),
});

/** A page of Stripe to go to. */
export const stripePageSchema = z.strictObject({ url: z.url() });

export type WorkspacePlan = z.infer<typeof workspacePlanSchema>;
export type StripePage = z.infer<typeof stripePageSchema>;
