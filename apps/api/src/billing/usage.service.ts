import { Injectable } from '@nestjs/common';
import type { CreditEntry, Page, PageQuery, Usage } from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Session } from '../access/session.js';
import { DatabaseService } from '../database/database.service.js';
import { NUMBER, readCursor, toPage } from '../database/pages.js';
import type { Tx } from '../database/schema.js';
import { limitOf, usedBytes } from '../files/files.service.js';
import { toPerson } from '../projects/person.js';
import { activeProjects } from '../projects/projects.service.js';
import { usedSeats } from '../workspaces/invitations.service.js';
import { requireRole } from '../workspaces/roles.js';
import { readCredits } from './credits.js';
import { PLANS } from './plans.js';

@Injectable()
export class UsageService {
  constructor(private readonly database: DatabaseService) {}

  async get(session: Session, workspaceId: string): Promise<Usage> {
    await this.as(session, (tx) =>
      requireRole(tx, workspaceId, session.profileId, 'editor'),
    );
    // Editors see the totals, but not the subscription or who is invited.
    return this.database.actAs({ role: 'app_service' }, async (tx) => {
      const { plan, ...credits } = await readCredits(tx, workspaceId);
      const { people, activeProjects: projects } = PLANS[plan];
      return {
        plan,
        people: { used: await usedSeats(tx, workspaceId), limit: people },
        activeProjects: {
          used: await activeProjects(tx, workspaceId),
          limit: projects === Infinity ? null : projects,
        },
        storage: {
          usedBytes: await usedBytes(tx, workspaceId),
          limitBytes: await limitOf(tx, workspaceId),
        },
        credits,
      };
    });
  }

  entries(
    session: Session,
    workspaceId: string,
    { cursor, limit }: PageQuery,
  ): Promise<Page<CreditEntry>> {
    const after = readCursor(cursor, [NUMBER]);
    return this.as(session, async (tx) => {
      await requireRole(tx, workspaceId, session.profileId, 'owner');
      // Each request belongs to whoever made it: here only what it cost.
      const rows = await sql<EntryRow>`
        select * from app.credit_details(${workspaceId})
        where ${after ? sql`id < ${Number(after[0])}` : sql`true`}
        order by id desc limit ${limit + 1}`.execute(tx);
      return toPage(
        rows.rows,
        limit,
        ({ id }) => [id],
        (row) => ({
          id: row.id,
          kind: row.kind,
          amount: row.amount,
          request: row.request_id
            ? {
                id: row.request_id,
                kind: row.request_kind!,
                person: toPerson(row.profile_id, row.full_name)!,
                project: row.project_id
                  ? { id: row.project_id, name: row.project_name! }
                  : null,
              }
            : null,
          createdAt: row.created_at.toISOString(),
        }),
      );
    });
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }
}

type EntryRow = {
  id: number;
  kind: CreditEntry['kind'];
  amount: number;
  request_id: string | null;
  request_kind: 'chat' | 'text' | 'image' | null;
  profile_id: string | null;
  full_name: string | null;
  project_id: string | null;
  project_name: string | null;
  created_at: Date;
};
