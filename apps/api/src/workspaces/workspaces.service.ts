import { HttpStatus, Injectable } from '@nestjs/common';
import type { Me, Members, MemberRole, UpdateMe } from '@trazzo/contracts';
import type { Session } from '../access/session.js';
import { DatabaseService } from '../database/database.service.js';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { createWorkspace, openAccount } from './account.js';
import { notFound, requireRole } from './roles.js';

@Injectable()
export class WorkspacesService {
  constructor(private readonly database: DatabaseService) {}

  getMe(session: Session): Promise<Me> {
    return this.as(session, (tx) => readMe(tx, session));
  }

  updateMe(session: Session, changes: UpdateMe): Promise<Me> {
    return this.as(session, async (tx) => {
      await openAccount(tx, session);
      await tx
        .updateTable('app.profiles')
        .set({
          full_name: changes.fullName,
          job_title: changes.jobTitle,
          locale: changes.locale,
          timezone: changes.timezone,
        })
        .where('id', '=', session.profileId)
        .execute();
      return readMe(tx, session);
    });
  }

  create(session: Session, name: string) {
    return this.as(session, async (tx) => {
      await openAccount(tx, session);
      const id = await createWorkspace(tx, name);
      return readWorkspace(tx, session, id);
    });
  }

  rename(session: Session, workspaceId: string, name: string) {
    return this.as(session, async (tx) => {
      await requireRole(tx, workspaceId, session.profileId, 'owner');
      await tx
        .updateTable('app.workspaces')
        .set({ name })
        .where('id', '=', workspaceId)
        .execute();
      return readWorkspace(tx, session, workspaceId);
    });
  }

  listMembers(session: Session, workspaceId: string): Promise<Members> {
    return this.as(session, async (tx) => {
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
    return this.asOwner(session, workspaceId, async (tx) => {
      const changed = await tx
        .updateTable('app.memberships')
        .set({ role })
        .where('workspace_id', '=', workspaceId)
        .where('profile_id', '=', profileId)
        .executeTakeFirst();
      if (!changed.numUpdatedRows) throw notFound('Member');
    });
  }

  removeMember(session: Session, workspaceId: string, profileId: string) {
    return this.asOwner(session, workspaceId, async (tx) => {
      const removed = await tx
        .deleteFrom('app.memberships')
        .where('workspace_id', '=', workspaceId)
        .where('profile_id', '=', profileId)
        .executeTakeFirst();
      if (!removed.numDeletedRows) throw notFound('Member');
    });
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }

  /** For changes in members, which must never leave a workspace ownerless. */
  private async asOwner(
    session: Session,
    workspaceId: string,
    run: (tx: Tx) => Promise<void>,
  ) {
    try {
      await this.as(session, async (tx) => {
        await requireRole(tx, workspaceId, session.profileId, 'owner');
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

async function readMe(tx: Tx, session: Session): Promise<Me> {
  const profile = await openAccount(tx, session);
  const workspaces = await myWorkspaces(tx, session)
    .orderBy('w.created_at')
    .orderBy('w.id')
    .execute();
  return { profile, workspaces };
}

function readWorkspace(tx: Tx, session: Session, id: string) {
  return myWorkspaces(tx, session)
    .where('w.id', '=', id)
    .executeTakeFirstOrThrow();
}

function myWorkspaces(tx: Tx, { profileId }: Session) {
  return tx
    .selectFrom('app.memberships as m')
    .innerJoin('app.workspaces as w', 'w.id', 'm.workspace_id')
    .where('m.profile_id', '=', profileId)
    .select(['w.id', 'w.name', 'w.currency', 'm.role']);
}

/** The database checks this rule, so two changes at once cannot break it. */
function isLastOwner(error: unknown) {
  return (
    error instanceof Error &&
    'constraint' in error &&
    error.constraint === 'memberships_one_owner'
  );
}
