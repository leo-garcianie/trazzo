import { z } from 'zod';
import { localeSchema } from './locale.js';

export const startDemoSchema = z.strictObject({ locale: localeSchema });

export const demoSchema = z.strictObject({
  workspaceId: z.uuid(),
  // The project with the most to see, and the link its client would open.
  projectId: z.uuid(),
  clientToken: z.string(),
  expiresAt: z.iso.datetime(),
});

export type StartDemo = z.infer<typeof startDemoSchema>;
export type Demo = z.infer<typeof demoSchema>;
