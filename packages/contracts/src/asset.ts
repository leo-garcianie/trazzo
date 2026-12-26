import { z } from 'zod';
import { pageOf, pageQuerySchema } from './page.js';
import { pieceSchema } from './piece.js';
import { personSchema, projectSchema } from './project.js';

export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const MIME_TYPES = [
  ...['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'],
  ...['video/mp4', 'video/quicktime', 'video/webm'],
  ...['application/pdf', 'application/zip'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
] as const;

export const fileSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  mimeType: z.string(),
  sizeBytes: z.int(),
  width: z.int().nullable(),
  height: z.int().nullable(),
});

export const createFileSchema = z.strictObject({
  name: z.string().trim().min(1).max(200),
  mimeType: z.enum(MIME_TYPES),
  sizeBytes: z.int().min(1),
  // Empty for what belongs to the whole workspace, like a logo.
  projectId: z.uuid().optional(),
});
export const uploadSchema = z.strictObject({
  fileId: z.uuid(),
  // PUT the file here, with its type in Content-Type.
  uploadUrl: z.url(),
});
export const completeFileSchema = z.strictObject({
  width: z.int().positive().max(100_000).optional(),
  height: z.int().positive().max(100_000).optional(),
});
export const fileUrlSchema = z.strictObject({
  url: z.url(),
  expiresAt: z.iso.datetime(),
});
/** Several files at once: `?ids=a,b`. */
export const listFileUrlsSchema = z.strictObject({
  ids: z
    .string()
    .transform((ids) => ids.split(','))
    .pipe(z.array(z.uuid()).max(100)),
});
/** By file. Those that cannot be seen are missing. */
export const fileUrlsSchema = z.record(z.uuid(), z.url());

export const assetStatusSchema = z.enum([
  'pending',
  'approved',
  'changes_requested',
]);
export const assetVersionSchema = z.strictObject({
  id: z.uuid(),
  number: z.int(),
  file: fileSchema,
  createdBy: personSchema,
  createdAt: z.iso.datetime(),
});
export const assetSchema = z.strictObject({
  id: z.uuid(),
  pieceId: z.uuid(),
  name: z.string(),
  format: z.string().nullable(),
  status: assetStatusSchema,
  // The first one is the current one.
  versions: z.array(assetVersionSchema),
});
export const createAssetSchema = z.strictObject({
  fileId: z.uuid(),
  name: z.string().trim().min(1).max(120),
  format: z.string().trim().min(1).max(40).optional(),
});
export const createAssetVersionSchema = z.strictObject({ fileId: z.uuid() });

export const creativeSchema = z.strictObject({
  asset: assetSchema,
  piece: pieceSchema.pick({ id: true, title: true, status: true }),
  project: projectSchema.pick({ id: true, name: true }),
});
export const creativesPageSchema = pageOf(creativeSchema);
export const listCreativesSchema = pageQuerySchema.extend({
  format: z.string().max(40).optional(),
});

export type File = z.infer<typeof fileSchema>;
export type CreateFile = z.infer<typeof createFileSchema>;
export type Upload = z.infer<typeof uploadSchema>;
export type CompleteFile = z.infer<typeof completeFileSchema>;
export type FileUrl = z.infer<typeof fileUrlSchema>;
export type ListFileUrls = z.infer<typeof listFileUrlsSchema>;
export type FileUrls = z.infer<typeof fileUrlsSchema>;
export type AssetStatus = z.infer<typeof assetStatusSchema>;
export type Asset = z.infer<typeof assetSchema>;
export type CreateAsset = z.infer<typeof createAssetSchema>;
export type CreateAssetVersion = z.infer<typeof createAssetVersionSchema>;
export type Creative = z.infer<typeof creativeSchema>;
export type ListCreatives = z.infer<typeof listCreativesSchema>;
