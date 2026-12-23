import { z } from 'zod';
import { fileSchema } from './asset.js';

export const brandColorSchema = z.strictObject({
  name: z.string().trim().min(1).max(40),
  hex: z.string().regex(/^#[\dA-F]{6}$/i),
});

/** The one of a color that was just added, until they choose it. */
export const NEW_BRAND_COLOR = '#000000';

export const brandKitSchema = z.strictObject({
  id: z.uuid(),
  workspaceId: z.uuid(),
  name: z.string(),
  logo: fileSchema.nullable(),
  // The first one is the main one.
  colors: z.array(brandColorSchema),
  // How the brand speaks, in the words of the team.
  voice: z.string(),
  updatedAt: z.iso.datetime(),
});

const editable = z.strictObject({
  name: z.string().trim().min(1).max(80),
  logoFileId: z.uuid().nullable(),
  colors: z.array(brandColorSchema).max(12),
  voice: z.string().trim().max(2000),
});

export const createBrandKitSchema = editable.partial().required({ name: true });
export const updateBrandKitSchema = editable
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'Nothing to change');

export type BrandColor = z.infer<typeof brandColorSchema>;
export type BrandKit = z.infer<typeof brandKitSchema>;
export type CreateBrandKit = z.infer<typeof createBrandKitSchema>;
export type UpdateBrandKit = z.infer<typeof updateBrandKitSchema>;
