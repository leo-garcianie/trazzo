import { z } from 'zod';
import { pageOf, pageQuerySchema } from './page.js';
import { pieceSchema } from './piece.js';
import { personSchema, projectSchema } from './project.js';

export const activityEntrySchema = z.strictObject({
  id: z.int(),
  // project.created, piece.moved, review.approved…
  type: z.string(),
  // What each type keeps is in the API: activity/record.ts.
  data: z.record(z.string(), z.unknown()),
  actor: z.strictObject({
    kind: z.enum(['person', 'client', 'ai', 'system']),
    id: z.uuid().nullable(),
    fullName: z.string().nullable(),
  }),
  // Who it was done to, when someone's role or access changed.
  target: personSchema.nullable(),
  project: projectSchema.pick({ id: true, name: true }).nullable(),
  piece: pieceSchema.pick({ id: true, title: true }).nullable(),
  createdAt: z.iso.datetime(),
});
export const activityPageSchema = pageOf(activityEntrySchema);
export const listActivitySchema = pageQuerySchema.extend({
  projectId: z.uuid().optional(),
  // One person of the team, or everything clients did.
  profileId: z.uuid().optional(),
  actor: z.literal('client').optional(),
});

export const notificationSchema = z.strictObject({
  id: z.uuid(),
  kind: z.enum(['mention', 'assignment', 'review', 'reply']),
  workspaceId: z.uuid(),
  readAt: z.iso.datetime().nullable(),
  entry: activityEntrySchema,
});
export const notificationsPageSchema = pageOf(notificationSchema).extend({
  unread: z.int(),
});
export const readNotificationsSchema = z.strictObject({
  // Without it, all of them.
  ids: z.array(z.uuid()).min(1).max(100).optional(),
});

export type ActivityEntry = z.infer<typeof activityEntrySchema>;
export type ListActivity = z.infer<typeof listActivitySchema>;
export type Notification = z.infer<typeof notificationSchema>;
export type NotificationsPage = z.infer<typeof notificationsPageSchema>;
export type ReadNotifications = z.infer<typeof readNotificationsSchema>;
