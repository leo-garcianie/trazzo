import { z } from 'zod';
import { assetSchema } from './asset.js';
import { documentContentSchema } from './document.js';
import { localeSchema } from './locale.js';
import { pieceSchema } from './piece.js';
import { projectSchema } from './project.js';
import { createThreadSchema, reviewSchema, threadSchema } from './review.js';

export const shareLinkSchema = z.strictObject({
  // The address is /r/{token}. Whoever has it can open the project.
  token: z.string(),
  // The language it opens in.
  locale: localeSchema,
  expiresAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export const saveShareLinkSchema = z.strictObject({
  locale: localeSchema.optional(),
  expiresAt: z.iso.datetime({ offset: true }).nullable().optional(),
});

/** What a client writes about themselves, once, to sign what they do. */
export const clientIdentitySchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
});

// Everything below is what a client can see. Never amounts, people in charge,
// drafts or internal comments.
export const sharedPieceSchema = pieceSchema.pick({
  id: true,
  kind: true,
  title: true,
  summary: true,
  status: true,
  dueOn: true,
  updatedAt: true,
});
export const sharedProjectSchema = projectSchema
  .pick({ id: true, name: true, cover: true, dueOn: true })
  .extend({
    workspaceName: z.string(),
    locale: localeSchema,
    archived: z.boolean(),
    client: clientIdentitySchema.nullable(),
    pieces: z.array(sharedPieceSchema),
  });
export const sharedPieceDetailSchema = z.strictObject({
  piece: sharedPieceSchema,
  // For texts. Send the revision back to approve them.
  document: z
    .strictObject({ content: documentContentSchema, revision: z.int() })
    .nullable(),
  assets: z.array(assetSchema),
  threads: z.array(threadSchema),
  reviews: z.array(reviewSchema),
});

export const createSharedThreadSchema = createThreadSchema.pick({
  body: true,
  anchor: true,
});
export const createSharedCommentSchema = createThreadSchema.pick({
  body: true,
});

export type ShareLink = z.infer<typeof shareLinkSchema>;
export type SaveShareLink = z.infer<typeof saveShareLinkSchema>;
export type ClientIdentity = z.infer<typeof clientIdentitySchema>;
export type SharedPiece = z.infer<typeof sharedPieceSchema>;
export type SharedProject = z.infer<typeof sharedProjectSchema>;
export type SharedPieceDetail = z.infer<typeof sharedPieceDetailSchema>;
export type CreateSharedThread = z.infer<typeof createSharedThreadSchema>;
export type CreateSharedComment = z.infer<typeof createSharedCommentSchema>;
