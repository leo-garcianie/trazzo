import { HttpStatus, Injectable } from '@nestjs/common';
import type { Members, MemberRole } from '@trazzo/contracts';
import type { Session } from '../access/session.js';
import { recordActivity } from '../activity/record.js';
import { DatabaseService } from '../database/database.service.js';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { once } from '../idempotency/once.js';
import { createWorkspace, myWorkspaces, openAccount } from './account.js';
import { photoOf } from './photo.js';
import { notFound, requireRole } from './roles.js';

@Injectable()
export class WorkspacesService {
  constructor(private readonly database: DatabaseService) {}

  create(session: Session, name: string, key?: string) {
    if (session.anonymous) {
      throw new AppError(
        HttpStatus.FORBIDDEN,
        'demo.limited',
        'Create an account to have your own workspaces',
      );
    }
    return this.as(session, async (tx) => {
      await openAccount(tx, session);
      const { profileId } = session;
      const request = { profileId, key, action: 'workspace.create', name };
      return once(tx, request, async () => {
        const id = await createWorkspace(tx, profileId, name);
        return readWorkspace(tx, session, id);
      });
    });
  }

  rename(session: Session, workspaceId: string, name: string) {
    return this.as(session, async (tx) => {
      await requireRole(tx, workspaceId, session.profileId, 'owner');
      const { name: from } = await tx
        .selectFrom('app.workspaces')
        .where('id', '=', workspaceId)
        .select('name')
        .forUpdate()
        .executeTakeFirstOrThrow();
      if (name !== from) {
        await tx
          .updateTable('app.workspaces')
          .set({ name })
          .where('id', '=', workspaceId)
          .execute();
        const { profileId } = session;
        await recordActivity(
          tx,
          { workspaceId, profileId },
          'workspace.renamed',
          { from, to: name },
        );
      }
      return readWorkspace(tx, session, workspaceId);
    });
  }

  listMembers(session: Session, workspaceId: string): Promise<Members> {
    return this.database.read(session, async (tx) => {
      await requireRole(tx, workspaceId, session.profileId, 'viewer');
      const members = await tx
        .selectFrom('app.memberships as m')
        .innerJoin('app.profiles as p', 'p.id', 'm.profile_id')
        .where('m.workspace_id', '=', workspaceId)
        .orderBy('m.created_at')
        .orderBy('p.id')
        .select([
          'p.id as profileId',
          'p.full_name as fullName',
          'p.job_title as jobTitle',
          photoOf('p.avatar_path').as('photo'),
          'm.role',
        ])
        .execute();
      // Row permissions leave this empty for anyone who is not an owner.
      const invitations = await tx
        .selectFrom('app.invitations')
        .where('workspace_id', '=', workspaceId)
        .where('accepted_at', 'is', null)
        .where('revoked_at', 'is', null)
        .orderBy('created_at')
        .orderBy('id')
        .select(['id', 'email', 'role', 'expires_at'])
        .execute();
      return {
        members,
        invitations: invitations.map(({ expires_at, ...invitation }) => ({
          ...invitation,
          expiresAt: expires_at.toISOString(),
        })),
      };
    });
  }

  changeRole(
    session: Session,
    workspaceId: string,
    profileId: string,
    role: MemberRole,
  ) {
    return this.changeMembers(session, workspaceId, 'owner', async (tx) => {
      const member = await findMember(tx, workspaceId, profileId);
      if (member.role === role) return;
      await tx
        .updateTable('app.memberships')
        .set({ role })
        .where('workspace_id', '=', workspaceId)
        .where('profile_id', '=', profileId)
        .execute();
      await recordActivity(
        tx,
        { workspaceId, profileId: session.profileId },
        'member.role_changed',
        { profileId, from: member.role, to: role },
      );
    });
  }

  /** An owner removes anyone. The rest can only remove themselves. */
  removeMember(session: Session, workspaceId: string, profileId: string) {
    const leaving = profileId === session.profileId;
    const role = leaving ? 'viewer' : 'owner';
    return this.changeMembers(session, workspaceId, role, async (tx) => {
      const where = { workspaceId, profileId: session.profileId };
      if (leaving) {
        // Before leaving: afterwards they can no longer write in the history.
        await recordActivity(tx, where, 'member.left', {});
      } else {
        await findMember(tx, workspaceId, profileId);
        await recordActivity(tx, where, 'member.removed', { profileId });
      }
      await tx
        .deleteFrom('app.memberships')
        .where('workspace_id', '=', workspaceId)
        .where('profile_id', '=', profileId)
        .execute();
    });
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }

  /** A workspace is never left without an owner. */
  private async changeMembers(
    session: Session,
    workspaceId: string,
    least: MemberRole,
    run: (tx: Tx) => Promise<void>,
  ) {
    try {
      await this.as(session, async (tx) => {
        await requireRole(tx, workspaceId, session.profileId, least);
        await run(tx);
      });
    } catch (error) {
      if (!isLastOwner(error)) throw error;
      throw new AppError(
        HttpStatus.CONFLICT,
        'workspace.last_owner',
        'A workspace needs at least one owner',
      );
    }
  }
}

/**
 * Locks the row, so the entry in the history tells what really changed. Only
 * for owners: nobody else can lock a membership, not even their own.
 */
async function findMember(tx: Tx, workspaceId: string, profileId: string) {
  const member = await tx
    .selectFrom('app.memberships')
    .where('workspace_id', '=', workspaceId)
    .where('profile_id', '=', profileId)
    .select('role')
    .forUpdate()
    .executeTakeFirst();
  if (!member) throw notFound('Member');
  return member;
}

function readWorkspace(tx: Tx, session: Session, id: string) {
  return myWorkspaces(tx, session)
    .where('w.id', '=', id)
    .executeTakeFirstOrThrow();
}

/** The database checks this rule, so two changes at once cannot break it. */
function isLastOwner(error: unknown) {
  return (
    error instanceof Error &&
    'constraint' in error &&
    error.constraint === 'memberships_one_owner'
  );
}
