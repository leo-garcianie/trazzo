import { z } from 'zod';
import { localeSchema } from './locale.js';
import { pageOf } from './page.js';
import { pieceKindSchema } from './piece.js';

export const conversationSchema = z.strictObject({
  id: z.uuid(),
  projectId: z.uuid(),
  // The beginning of the first question. Empty until there is one.
  title: z.string(),
  updatedAt: z.iso.datetime(),
});

export const proposedPieceSchema = z.strictObject({
  kind: pieceKindSchema,
  title: z.string().trim().min(1).max(200),
  summary: z.string().trim().max(2000),
});

export const aiMessageSchema = z.strictObject({
  id: z.uuid(),
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  // A stopped or failed answer can be resumed while it is the last message.
  status: z.enum(['streaming', 'complete', 'stopped', 'failed']),
  // The texts it read, besides the list of pieces.
  sources: z.array(z.strictObject({ pieceId: z.uuid(), title: z.string() })),
  // Pieces to add to the board, if the person says so.
  proposal: z.array(proposedPieceSchema).nullable(),
  createdAt: z.iso.datetime(),
});
export const aiMessagesPageSchema = pageOf(aiMessageSchema);

export const askSchema = z.union([
  z.strictObject({
    text: z.string().trim().min(1).max(8000),
    // The language of the answer. Without it, the one of the project.
    locale: localeSchema.optional(),
  }),
  z.strictObject({
    resume: z.literal(true),
    locale: localeSchema.optional(),
  }),
]);

/** What arrives while it answers, one JSON per `data:` line. */
export const chatEventSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('start'),
    // Null when it resumes an answer.
    question: aiMessageSchema.nullable(),
    answer: aiMessageSchema,
  }),
  z.strictObject({ type: z.literal('text'), text: z.string() }),
  z.strictObject({
    type: z.literal('end'),
    answer: aiMessageSchema,
    credits: z.strictObject({ used: z.int(), left: z.int() }),
    // An error code, when it failed.
    error: z.string().nullable(),
  }),
]);

export const rewriteToneSchema = z.enum(['shorter', 'bold', 'warm', 'playful']);
export const rewriteSchema = z.strictObject({
  text: z.string().trim().min(1).max(4000),
  tone: rewriteToneSchema,
  locale: localeSchema.optional(),
});
export const rewrittenSchema = z.strictObject({
  options: z.array(z.string()).min(1),
});

export type Conversation = z.infer<typeof conversationSchema>;
export type ProposedPiece = z.infer<typeof proposedPieceSchema>;
export type AiMessage = z.infer<typeof aiMessageSchema>;
export type Ask = z.infer<typeof askSchema>;
export type ChatEvent = z.infer<typeof chatEventSchema>;
export type RewriteTone = z.infer<typeof rewriteToneSchema>;
export type Rewrite = z.infer<typeof rewriteSchema>;
export type Rewritten = z.infer<typeof rewrittenSchema>;
