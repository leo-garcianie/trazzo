import { z } from 'zod';
import { pageOf } from './page.js';
import { personSchema, projectSchema } from './project.js';

export const planSchema = z.enum(['free', 'team']);

export const usageSchema = z.strictObject({
  plan: planSchema,
  // Pending invitations hold a seat too.
  people: z.strictObject({ used: z.int(), limit: z.int() }),
  // Null: no limit.
  activeProjects: z.strictObject({
    used: z.int(),
    limit: z.int().nullable(),
  }),
  storage: z.strictObject({ usedBytes: z.int(), limitBytes: z.int() }),
  credits: z.strictObject({
    left: z.int(),
    granted: z.int(),
    renewsOn: z.iso.date(),
  }),
});

/** A line of the current month. All of them add up to the credits left. */
export const creditEntrySchema = z.strictObject({
  id: z.int(),
  kind: z.enum(['grant', 'usage', 'refund']),
  // Negative when they were spent.
  amount: z.int(),
  // What they were spent on. Null when they came with the plan.
  request: z
    .strictObject({
      id: z.uuid(),
      kind: z.enum(['chat', 'text', 'image']),
      person: personSchema,
      project: projectSchema.pick({ id: true, name: true }).nullable(),
    })
    .nullable(),
  createdAt: z.iso.datetime(),
});
export const creditEntriesPageSchema = pageOf(creditEntrySchema);

export type Plan = z.infer<typeof planSchema>;
export type Usage = z.infer<typeof usageSchema>;
export type CreditEntry = z.infer<typeof creditEntrySchema>;
