import { HttpStatus } from '@nestjs/common';
import type { MemberRole } from '@trazzo/contracts';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { notFound, requireRole } from '../workspaces/roles.js';

/** The project, if the person has the role. Deleted ones do not exist. */
export async function readableProject(
  tx: Tx,
  projectId: string,
  profileId: string,
  least: MemberRole = 'viewer',
) {
  const project = await tx
    .selectFrom('app.projects')
    .where('id', '=', projectId)
    .where('deleted_at', 'is', null)
    .select([
      'id',
      'workspace_id as workspaceId',
      'archived_at as archivedAt',
      'lead_id as leadId',
      'requires_client_approval as requiresClientApproval',
    ])
    .executeTakeFirst();
  if (!project) throw notFound('Project');
  await requireRole(tx, project.workspaceId, profileId, least);
  return project;
}

/** To change it or its pieces. Archived projects can only be read. */
export async function editableProject(
  tx: Tx,
  projectId: string,
  profileId: string,
) {
  const project = await readableProject(tx, projectId, profileId, 'editor');
  requireActive(project);
  return project;
}

export function requireActive(project: { archivedAt: Date | null }) {
  if (project.archivedAt) {
    throw new AppError(
      HttpStatus.CONFLICT,
      'project.archived',
      'Recover the project to change it',
    );
  }
}

export async function requireMember(
  tx: Tx,
  workspaceId: string,
  profileId: string | null | undefined,
) {
  if (!profileId) return;
  const member = await tx
    .selectFrom('app.memberships')
    .where('workspace_id', '=', workspaceId)
    .where('profile_id', '=', profileId)
    .select('profile_id')
    .executeTakeFirst();
  if (!member) {
    throw new AppError(
      HttpStatus.CONFLICT,
      'member.not_found',
      'The person in charge must be a member',
    );
  }
}
