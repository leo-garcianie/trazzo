import { z } from 'zod';

/** Someone from the team, or a client who wrote their own name. */
export const authorSchema = z.strictObject({
  kind: z.enum(['person', 'client']),
  id: z.uuid(),
  fullName: z.string(),
});

const bodySchema = z.string().trim().min(1).max(5000);
const mentionsSchema = z.array(z.uuid()).max(20).default([]);

export const commentSchema = z.strictObject({
  id: z.uuid(),
  author: authorSchema,
  // Null when it was deleted: its place in the conversation stays.
  body: z.string().nullable(),
  mentions: z.array(z.uuid()),
  createdAt: z.iso.datetime(),
  editedAt: z.iso.datetime().nullable(),
});

export const anchorSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('general') }),
  // Proportion of the width and height, so it fits any screen.
  z.strictObject({
    type: z.literal('point'),
    assetVersionId: z.uuid(),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
  }),
  // Letters of `plainText`. Null: that text does not exist anymore.
  z.strictObject({
    type: z.literal('text'),
    quote: z.string(),
    start: z.int().nullable(),
    end: z.int().nullable(),
  }),
]);

export const threadSchema = z.strictObject({
  id: z.uuid(),
  pieceId: z.uuid(),
  anchor: anchorSchema,
  // The client only sees the shared ones.
  visibility: z.enum(['internal', 'shared']),
  resolvedAt: z.iso.datetime().nullable(),
  comments: z.array(commentSchema),
});

export const newAnchorSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('general') }),
  z.strictObject({
    type: z.literal('point'),
    assetVersionId: z.uuid(),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
  }),
  z.strictObject({
    type: z.literal('text'),
    quote: z.string().min(1).max(5000),
    start: z.int().min(0),
  }),
]);
export const createCommentSchema = z.strictObject({
  body: bodySchema,
  mentions: mentionsSchema,
});
export const createThreadSchema = createCommentSchema.extend({
  anchor: newAnchorSchema.default({ type: 'general' }),
  visibility: z.enum(['internal', 'shared']).default('internal'),
});
export const updateThreadSchema = z.strictObject({ resolved: z.boolean() });
export const updateCommentSchema = z.strictObject({ body: bodySchema });

export const reviewDecisionSchema = z.enum(['approved', 'changes_requested']);

export const reviewSchema = z.strictObject({
  id: z.uuid(),
  decision: reviewDecisionSchema,
  author: authorSchema,
  assetVersionId: z.uuid().nullable(),
  documentVersionId: z.uuid().nullable(),
  // The conversation about what to change.
  threadId: z.uuid().nullable(),
  // False when something newer made it count no more.
  current: z.boolean(),
  createdAt: z.iso.datetime(),
});

/** About exactly what the person saw: a variation or a text. */
export const createReviewSchema = z
  .strictObject({
    decision: reviewDecisionSchema,
    comment: bodySchema.optional(),
    assetVersionId: z.uuid().optional(),
    documentRevision: z.int().positive().optional(),
  })
  .refine(
    ({ decision, comment }) => decision === 'approved' || comment,
    'Say what to change',
  )
  .refine(
    ({ assetVersionId, documentRevision }) =>
      (assetVersionId === undefined) !== (documentRevision === undefined),
    'Review one variation or the text',
  );

export type Author = z.infer<typeof authorSchema>;
export type Comment = z.infer<typeof commentSchema>;
export type Thread = z.infer<typeof threadSchema>;
export type CreateThread = z.infer<typeof createThreadSchema>;
export type CreateComment = z.infer<typeof createCommentSchema>;
export type UpdateThread = z.infer<typeof updateThreadSchema>;
export type UpdateComment = z.infer<typeof updateCommentSchema>;
export type Review = z.infer<typeof reviewSchema>;
export type CreateReview = z.infer<typeof createReviewSchema>;
