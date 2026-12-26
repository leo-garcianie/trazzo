import { z } from 'zod';
import { amountSchema, moneySchema, personSchema } from './project.js';

export const pieceKindSchema = z.enum(['copy', 'brief', 'creative', 'files']);
export const pieceStatusSchema = z.enum([
  'draft',
  'in_review',
  'approved',
  'delivered',
]);

/** Where each piece can go: docs/states.md. */
export const PIECE_MOVES = {
  draft: ['in_review'],
  in_review: ['approved', 'draft'],
  approved: ['delivered', 'draft'],
  delivered: ['draft'],
} as const satisfies Record<
  z.infer<typeof pieceStatusSchema>,
  z.infer<typeof pieceStatusSchema>[]
>;

export const pieceSchema = z.strictObject({
  id: z.uuid(),
  projectId: z.uuid(),
  kind: pieceKindSchema,
  title: z.string(),
  summary: z.string(),
  status: pieceStatusSchema,
  // Order inside its column.
  position: z.number(),
  assignee: personSchema.nullable(),
  startsOn: z.iso.date().nullable(),
  dueOn: z.iso.date().nullable(),
  madeWithAi: z.boolean(),
  // Goes up with every change. Send it back to change the piece.
  revision: z.int(),
  updatedAt: z.iso.datetime(),
  // Missing for viewers, who cannot see amounts.
  cost: moneySchema.nullable().optional(),
});

/** Can be recovered until 30 days after `deletedAt`. */
export const deletedPieceSchema = pieceSchema
  .pick({ id: true, kind: true, title: true })
  .extend({ deletedAt: z.iso.datetime() });

const editable = z.strictObject({
  title: z.string().trim().min(1).max(200),
  summary: z.string().trim().max(2000),
  assigneeId: z.uuid().nullable(),
  startsOn: z.iso.date().nullable(),
  dueOn: z.iso.date().nullable(),
  costMinor: amountSchema.nullable(),
});

export const createPiecesSchema = z.strictObject({
  pieces: z
    .array(
      editable
        .partial()
        .required({ title: true })
        .extend({ kind: pieceKindSchema }),
    )
    .min(1)
    .max(50),
  // The answer of Trazzo IA they come from. It marks them as made with AI.
  aiMessageId: z.uuid().optional(),
});

export const updatePieceSchema = editable
  .partial()
  .extend({ revision: z.int().positive() })
  .refine((changes) => Object.keys(changes).length > 1, 'Nothing to change');

export const movePieceSchema = z.strictObject({
  revision: z.int().positive(),
  status: pieceStatusSchema,
  // The piece that ends up right above, or null to go first.
  afterId: z.uuid().nullable(),
});

export type PieceKind = z.infer<typeof pieceKindSchema>;
export type PieceStatus = z.infer<typeof pieceStatusSchema>;
export type DeletedPiece = z.infer<typeof deletedPieceSchema>;
export type Piece = z.infer<typeof pieceSchema>;
export type CreatePieces = z.infer<typeof createPiecesSchema>;
export type UpdatePiece = z.infer<typeof updatePieceSchema>;
export type MovePiece = z.infer<typeof movePieceSchema>;
