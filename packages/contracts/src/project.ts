import { z } from 'zod';
import { localeSchema } from './locale.js';

export const COVERS = [
  ...['sketch', 'stamp', 'swatches', 'team'],
  ...['bag', 'tote', 'cup', 'box'],
  ...['phone', 'megaphone', 'chat', 'heart'],
  ...['camera', 'video', 'clapperboard', 'ring_light'],
  ...['cursor', 'article', 'mail', 'book'],
  ...['branch', 'landscape', 'gift', 'balloons'],
] as const;

export const illustrationSchema = z.strictObject({
  key: z.enum(COVERS),
  background: z.enum(['oat', 'sage', 'rose', 'ink']),
});
/** One of the illustrations, or an own photo. */
export const coverSchema = z.union([
  illustrationSchema,
  z.strictObject({ fileId: z.uuid() }),
]);

export const projectTemplateSchema = z.enum([
  'identity',
  'launch',
  'social',
  'blank',
]);
/** For whoever does not choose one. */
export const TEMPLATE_COVERS: Record<
  z.infer<typeof projectTemplateSchema>,
  z.infer<typeof illustrationSchema>
> = {
  identity: { key: 'stamp', background: 'sage' },
  launch: { key: 'megaphone', background: 'rose' },
  social: { key: 'phone', background: 'oat' },
  blank: { key: 'sketch', background: 'oat' },
};
export const projectStateSchema = z.enum(['active', 'archived', 'deleted']);

export const personSchema = z.strictObject({
  id: z.uuid(),
  fullName: z.string(),
});

/** In the smallest unit of the currency: cents. */
export const moneySchema = z.strictObject({
  amountMinor: z.int(),
  currency: z.string(),
});
export const amountSchema = z.int().min(0).max(1_000_000_000_000);

export const projectSchema = z.strictObject({
  id: z.uuid(),
  workspaceId: z.uuid(),
  name: z.string(),
  template: projectTemplateSchema,
  cover: coverSchema,
  lead: personSchema.nullable(),
  dueOn: z.iso.date().nullable(),
  // The language the AI writes in, and the brand it follows.
  contentLocale: localeSchema,
  brandKitId: z.uuid().nullable(),
  requiresClientApproval: z.boolean(),
  state: projectStateSchema,
  // Can be recovered until 30 days after this.
  deletedAt: z.iso.datetime().nullable(),
  pieces: z.strictObject({
    draft: z.int(),
    in_review: z.int(),
    approved: z.int(),
    delivered: z.int(),
  }),
  // Missing for viewers, who cannot see amounts.
  budget: moneySchema.nullable().optional(),
});

const editable = z.strictObject({
  name: z.string().trim().min(1).max(120),
  cover: coverSchema,
  leadId: z.uuid().nullable(),
  dueOn: z.iso.date().nullable(),
  budgetMinor: amountSchema.nullable(),
  contentLocale: localeSchema,
  brandKitId: z.uuid().nullable(),
  requiresClientApproval: z.boolean(),
});

export const createProjectSchema = editable
  .partial()
  .required({ name: true })
  .extend({ template: projectTemplateSchema.default('blank') });

export const updateProjectSchema = editable
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'Nothing to change');

export const listProjectsSchema = z.strictObject({
  state: projectStateSchema.default('active'),
});

export type Illustration = z.infer<typeof illustrationSchema>;
export type Cover = z.infer<typeof coverSchema>;
export type ProjectTemplate = z.infer<typeof projectTemplateSchema>;
export type ProjectState = z.infer<typeof projectStateSchema>;
export type Project = z.infer<typeof projectSchema>;
export type CreateProject = z.infer<typeof createProjectSchema>;
export type NewProject = z.input<typeof createProjectSchema>;
export type UpdateProject = z.infer<typeof updateProjectSchema>;
export type ListProjects = z.infer<typeof listProjectsSchema>;
