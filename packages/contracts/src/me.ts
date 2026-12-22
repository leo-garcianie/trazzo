import { z } from 'zod';
import { workspaceSchema } from './workspace.js';

export const localeSchema = z.enum(['es', 'en']);

export const profileSchema = z.strictObject({
  id: z.uuid(),
  fullName: z.string(),
  jobTitle: z.string().nullable(),
  locale: localeSchema,
  timezone: z.string(),
});

export const meSchema = z.strictObject({
  profile: profileSchema,
  workspaces: z.array(workspaceSchema),
});

export const updateMeSchema = z
  .strictObject({
    fullName: z.string().trim().min(1).max(120),
    jobTitle: z.string().trim().min(1).max(120).nullable(),
    locale: localeSchema,
    timezone: z.string().refine(isTimezone, 'Unknown time zone'),
  })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'Nothing to change');

export type Locale = z.infer<typeof localeSchema>;
export type Me = z.infer<typeof meSchema>;
export type UpdateMe = z.infer<typeof updateMeSchema>;

function isTimezone(name: string) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: name });
    return true;
  } catch {
    return false;
  }
}
