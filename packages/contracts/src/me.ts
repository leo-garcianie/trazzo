import { z } from 'zod';

export const localeSchema = z.enum(['es', 'en']);
export const memberRoleSchema = z.enum(['owner', 'editor', 'viewer']);

export const meSchema = z.strictObject({
  profile: z.strictObject({
    id: z.uuid(),
    fullName: z.string(),
    jobTitle: z.string().nullable(),
    locale: localeSchema,
    timezone: z.string(),
  }),
  workspaces: z.array(
    z.strictObject({
      id: z.uuid(),
      name: z.string(),
      currency: z.string(),
      role: memberRoleSchema,
    }),
  ),
});

export type Locale = z.infer<typeof localeSchema>;
export type MemberRole = z.infer<typeof memberRoleSchema>;
export type Me = z.infer<typeof meSchema>;
