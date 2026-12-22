import { z } from 'zod';
import { fileSchema } from './asset.js';

/** What each image costs. The web shows it before asking for them. */
export const IMAGE_CREDITS = 12;
export const IMAGE_COUNTS = [1, 2, 4, 8] as const;

export const imageFormatSchema = z.enum(['feed', 'story', 'banner', 'email']);

export const createImagesSchema = z.strictObject({
  prompt: z.string().trim().min(1).max(2000),
  format: imageFormatSchema,
  count: z.literal([...IMAGE_COUNTS]),
  // Without it, the kit of the project. Null: none.
  brandKitId: z.uuid().nullable().optional(),
});

export const imageRequestSchema = z.strictObject({
  id: z.uuid(),
  // partial: some failed, and were not charged.
  status: z.enum(['queued', 'running', 'done', 'partial', 'failed']),
  // The ones that are ready. Add them to a piece with their id.
  files: z.array(fileSchema),
  // An error code, when some failed.
  error: z.string().nullable(),
  createdAt: z.iso.datetime(),
});

export type ImageFormat = z.infer<typeof imageFormatSchema>;
export type CreateImages = z.infer<typeof createImagesSchema>;
export type ImageRequest = z.infer<typeof imageRequestSchema>;
