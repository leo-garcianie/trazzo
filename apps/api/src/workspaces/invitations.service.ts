import { createHash, randomBytes } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import type {
  AcceptedInvitation,
  Invite,
  SentInvitation,
} from '@trazzo/contracts';
import { sql, type UpdateObject } from 'kysely';
import type { Session } from '../access/session.js';
import { recordActivity } from '../activity/record.js';
import { PLANS } from '../billing/plans.js';
import { DatabaseService } from '../database/database.service.js';
import type { Database, Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { Mailer } from '../mail/mailer.js';
import { myWorkspaces, openAccount } from './account.js';
import { notFound, requireRole } from './roles.js';

@Injectable()
export class InvitationsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly mailer: Mailer,
  ) {}

  async invite(
    session: Session,
    workspaceId: string,
    { email, role }: Invite,
  ): Promise<SentInvitation> {
    const { token, tokenHash } = newToken();
    const invitation = await this.as(session, async (tx) => {
      await requireRole(tx, workspaceId, session.profileId, 'owner');
      await requireSeat(tx, workspaceId);
      const created = await tx
        .insertInto('app.invitations')
        .values({
          workspace_id: workspaceId,
          email,
          role,
          token_hash: tokenHash,
          invited_by: session.profileId,
        })
        .onConflict((conflict) => conflict.doNothing())
        .returning(['id', 'expires_at'])
        .executeTakeFirst();
      if (!created) {
        throw new AppError(
          HttpStatus.CONFLICT,
          'invitation.already_pending',
          'This email already has a pending invitation',
        );
      }
      const { id, expires_at } = created;
      return { id, email, role, expiresAt: expires_at.toISOString() };
    });
    await this.mailer.sendInvitation({ email, token });
    return { ...invitation, token };
  }

  /** The previous link stops working and the 7 days start again. */
  async resend(session: Session, id: string): Promise<SentInvitation> {
    const { token, tokenHash } = newToken();
    const { expires_at, ...invitation } = await this.changePending(
      session,
      id,
      {
        token_hash: tokenHash,
        expires_at: sql<Date>`now() + interval '7 days'`,
      },
    );
    await this.mailer.sendInvitation({ email: invitation.email, token });
    return { ...invitation, expiresAt: expires_at.toISOString(), token };
  }

  async revoke(session: Session, id: string) {
    await this.changePending(session, id, { revoked_at: sql<Date>`now()` });
  }

  async accept(session: Session, token: string): Promise<AcceptedInvitation> {
    const workspaceId = await this.as(session, async (tx) => {
      await openAccount(tx, session);
      const before = await myWorkspaces(tx, session).execute();
      const { rows } = await sql<{ id: string | null }>`
        select app.accept_invitation(${hash(token)}, ${session.email ?? ''}) as id
      `.execute(tx);
      const workspaceId = rows[0].id;
      if (!workspaceId) return null;
      // Whoever was already a member keeps their role: nothing changed.
      if (before.some(({ id }) => id === workspaceId)) return workspaceId;
      const { role } = await myWorkspaces(tx, session)
        .where('w.id', '=', workspaceId)
        .executeTakeFirstOrThrow();
      const { profileId } = session;
      await recordActivity(tx, { workspaceId, profileId }, 'member.joined', {
        role,
      });
      return workspaceId;
    });
    return {
      workspaceId: workspaceId ?? (await this.explain(session, token)),
    };
  }

  /** Why it could not be accepted, and who can send another one. */
  private async explain(session: Session, token: string) {
    const invitation = await this.database.actAs(
      { role: 'app_service' },
      (tx) =>
        tx
          .selectFrom('app.invitations as i')
          .innerJoin('app.workspaces as w', 'w.id', 'i.workspace_id')
          .innerJoin('app.profiles as p', 'p.id', 'i.invited_by')
          .leftJoin('app.memberships as m', (join) =>
            join
              .onRef('m.workspace_id', '=', 'i.workspace_id')
              .on('m.profile_id', '=', session.profileId),
          )
          .where('i.token_hash', '=', hash(token))
          .select([
            'i.workspace_id',
            'i.email',
            'i.accepted_at',
            'i.revoked_at',
            'w.name as workspaceName',
            'p.full_name as invitedBy',
            'm.role as myRole',
          ])
          .executeTakeFirst(),
    );
    if (!invitation) throw notFound('Invitation');
    const { workspaceName, invitedBy } = invitation;
    const reject = (code: string, message: string) =>
      new AppError(HttpStatus.CONFLICT, code, message, {
        workspaceName,
        invitedBy,
      });

    if (invitation.email !== session.email?.toLowerCase()) {
      throw reject('invitation.wrong_email', 'Meant for another email');
    }
    // Opening the link twice is fine for whoever already got in with it.
    if (invitation.accepted_at && invitation.myRole) {
      return invitation.workspace_id;
    }
    if (invitation.accepted_at) {
      throw reject('invitation.used', 'Already used');
    }
    if (invitation.revoked_at) throw reject('invitation.revoked', 'Revoked');
    throw reject('invitation.expired', 'Expired');
  }

  /** Only owners reach invitations; for anyone else it does not exist. */
  private async changePending(
    session: Session,
    id: string,
    changes: UpdateObject<Database, 'app.invitations'>,
  ) {
    const invitation = await this.as(session, (tx) =>
      tx
        .updateTable('app.invitations')
        .set(changes)
        .where('id', '=', id)
        .where('accepted_at', 'is', null)
        .where('revoked_at', 'is', null)
        .returning(['id', 'email', 'role', 'expires_at'])
        .executeTakeFirst(),
    );
    if (!invitation) throw notFound('Invitation');
    return invitation;
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }
}

/** Pending invitations hold a seat, so accepting one never goes over. */
async function requireSeat(tx: Tx, workspaceId: string) {
  // Locks the workspace: two invitations at once cannot take the last seat.
  await tx
    .selectFrom('app.workspaces')
    .where('id', '=', workspaceId)
    .select('id')
    .forUpdate()
    .execute();
  const { plan } = await tx
    .selectFrom('app.subscriptions')
    .where('workspace_id', '=', workspaceId)
    .select('plan')
    .executeTakeFirstOrThrow();
  const limit = PLANS[plan].people;
  if ((await usedSeats(tx, workspaceId)) >= limit) {
    throw new AppError(
      HttpStatus.PAYMENT_REQUIRED,
      'plan.people_limit',
      'The plan has no room for more people',
      { plan, limit },
    );
  }
}

/** Members and pending invitations. */
export async function usedSeats(tx: Tx, workspaceId: string) {
  const { members, invitations } = await tx
    .selectFrom('app.workspaces as s')
    .where('s.id', '=', workspaceId)
    .select((eb) => [
      eb
        .selectFrom('app.memberships as m')
        .whereRef('m.workspace_id', '=', 's.id')
        .select(sql<number>`count(*)::int`.as('count'))
        .$asScalar()
        .$notNull()
        .as('members'),
      eb
        .selectFrom('app.invitations as i')
        .whereRef('i.workspace_id', '=', 's.id')
        .where('i.accepted_at', 'is', null)
        .where('i.revoked_at', 'is', null)
        .select(sql<number>`count(*)::int`.as('count'))
        .$asScalar()
        .$notNull()
        .as('invitations'),
    ])
    .executeTakeFirstOrThrow();
  return members + invitations;
}

function newToken() {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: hash(token) };
}

function hash(token: string) {
  return createHash('sha256').update(token).digest('hex');
}
