import { z } from 'zod';
import { profileSchema } from './me.js';
import { workspaceSchema } from './workspace.js';

/** A copy of everything the person wrote, where they still have access. */
export const accountExportSchema = z.strictObject({
  profile: profileSchema.extend({ email: z.string().nullable() }),
  workspaces: z.array(workspaceSchema),
  comments: z.array(
    z.strictObject({
      pieceId: z.uuid(),
      body: z.string(),
      createdAt: z.iso.datetime(),
    }),
  ),
  reviews: z.array(
    z.strictObject({
      pieceId: z.uuid(),
      decision: z.string(),
      createdAt: z.iso.datetime(),
    }),
  ),
  conversations: z.array(
    z.strictObject({
      title: z.string(),
      createdAt: z.iso.datetime(),
      messages: z.array(
        z.strictObject({ role: z.string(), content: z.string() }),
      ),
    }),
  ),
});

export const deleteAccountSchema = z.strictObject({
  // Workspaces with no other owner, which the person agrees to delete.
  deleteWorkspaces: z.array(z.uuid()).max(1000),
});

export type AccountExport = z.infer<typeof accountExportSchema>;
export type DeleteAccount = z.infer<typeof deleteAccountSchema>;
