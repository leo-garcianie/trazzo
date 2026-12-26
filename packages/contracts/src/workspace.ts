import { z } from 'zod';

export const memberRoleSchema = z.enum(['owner', 'editor', 'viewer']);

export const workspaceSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  currency: z.string(),
  role: memberRoleSchema,
  // Only in the demo: when it is deleted.
  demoExpiresAt: z.iso.datetime().nullable(),
});

/** To create a workspace or to rename it. */
export const workspaceNameSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
});

export const memberSchema = z.strictObject({
  profileId: z.uuid(),
  fullName: z.string(),
  jobTitle: z.string().nullable(),
  photo: z.string().nullable(),
  role: memberRoleSchema,
});

export const invitationSchema = z.strictObject({
  id: z.uuid(),
  email: z.email(),
  role: memberRoleSchema,
  expiresAt: z.iso.datetime(),
});

/** The token is only known now: later, a new link has to be made. */
export const sentInvitationSchema = invitationSchema.extend({
  token: z.string(),
});

export const membersSchema = z.strictObject({
  members: z.array(memberSchema),
  // Pending ones, expired included. Always empty unless you are an owner.
  invitations: z.array(invitationSchema),
});

export const changeRoleSchema = z.strictObject({ role: memberRoleSchema });

export const inviteSchema = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  role: memberRoleSchema,
});

export const acceptInvitationSchema = z.strictObject({
  token: z.string().min(1).max(100),
});

export const acceptedInvitationSchema = z.strictObject({
  workspaceId: z.uuid(),
});

export type MemberRole = z.infer<typeof memberRoleSchema>;
export type Workspace = z.infer<typeof workspaceSchema>;
export type WorkspaceName = z.infer<typeof workspaceNameSchema>;
export type Member = z.infer<typeof memberSchema>;
export type Members = z.infer<typeof membersSchema>;
export type SentInvitation = z.infer<typeof sentInvitationSchema>;
export type ChangeRole = z.infer<typeof changeRoleSchema>;
export type Invite = z.infer<typeof inviteSchema>;
export type AcceptInvitation = z.infer<typeof acceptInvitationSchema>;
export type AcceptedInvitation = z.infer<typeof acceptedInvitationSchema>;
