import { HttpStatus } from '@nestjs/common';
import { memberRoleSchema, type MemberRole } from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';

// From most to least powerful.
const ROLES = memberRoleSchema.options;

/**
 * Stops unless the person has at least that role in the workspace. The
 * database enforces the same; this gives an answer that explains why.
 * Returns the role they have: in Free, editors can only read.
 */
export async function requireRole(
  tx: Tx,
  workspaceId: string,
  profileId: string,
  least: MemberRole,
) {
  const member = await tx
    .selectFrom('app.memberships')
    .where('workspace_id', '=', workspaceId)
    .where('profile_id', '=', profileId)
    .select([
      'role',
      sql<MemberRole>`app.effective_role(role, workspace_id)`.as('effective'),
    ])
    .executeTakeFirst();
  // Someone from outside does not learn that the workspace exists.
  if (!member) throw notFound('Workspace');
  if (!reaches(member.effective, least)) {
    if (reaches(member.role, least)) {
      throw new AppError(
        HttpStatus.PAYMENT_REQUIRED,
        'plan.read_only',
        'In Free only the owner can make changes',
      );
    }
    throw new AppError(
      HttpStatus.FORBIDDEN,
      'permission.denied',
      `Only for ${least} or above`,
    );
  }
  return member.effective;
}

function reaches(role: MemberRole, least: MemberRole) {
  return ROLES.indexOf(role) <= ROLES.indexOf(least);
}

export function notFound(what: string) {
  return new AppError(
    HttpStatus.NOT_FOUND,
    'resource.not_found',
    `${what} not found`,
  );
}
