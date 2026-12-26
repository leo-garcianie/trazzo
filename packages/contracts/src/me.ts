import { z } from 'zod';
import { localeSchema } from './locale.js';
import { workspaceSchema } from './workspace.js';

export const profileSchema = z.strictObject({
  id: z.uuid(),
  fullName: z.string(),
  jobTitle: z.string().nullable(),
  locale: localeSchema,
  timezone: z.string(),
  // Which photo it is: it changes with every one. Null shows the initials.
  photo: z.string().nullable(),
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

/** A small JPEG, in base64. */
export const savePhotoSchema = z.strictObject({
  image: z.base64().max(90_000),
});

export type SavePhoto = z.infer<typeof savePhotoSchema>;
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
