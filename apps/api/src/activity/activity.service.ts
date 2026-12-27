import { Injectable } from '@nestjs/common';
import type {
  ActivityEntry,
  ListActivity,
  NotificationsPage,
  Page,
  PageQuery,
  ReadNotifications,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Session } from '../access/session.js';
import { DatabaseService } from '../database/database.service.js';
import { NUMBER, readCursor, toPage } from '../database/pages.js';
import type { Tx } from '../database/schema.js';
import { toPerson } from '../projects/person.js';
import { requireRole } from '../workspaces/roles.js';

@Injectable()
export class ActivityService {
  constructor(private readonly database: DatabaseService) {}

  list(
    session: Session,
    workspaceId: string,
    { projectId, profileId, actor, cursor, limit }: ListActivity,
  ): Promise<Page<ActivityEntry>> {
    const after = readCursor(cursor, [NUMBER]);
    return this.database.read(session, async (tx) => {
      await requireRole(tx, workspaceId, session.profileId, 'viewer');
      const rows = await entryRows(tx)
        .where('e.workspace_id', '=', workspaceId)
        .$if(projectId !== undefined, (q) =>
          q.where('e.project_id', '=', projectId!),
        )
        .$if(profileId !== undefined, (q) =>
          q.where('e.actor_profile_id', '=', profileId!),
        )
        .$if(actor !== undefined, (q) => q.where('e.actor_kind', '=', actor!))
        .$if(after !== null, (q) => q.where('e.id', '<', Number(after![0])))
        .orderBy('e.id', 'desc')
        .limit(limit + 1)
        .execute();
      return toPage(rows, limit, ({ id }) => [id], toEntry);
    });
  }

  /** Those of the workspaces they are still in. */
  notifications(
    session: Session,
    { cursor, limit }: PageQuery,
  ): Promise<NotificationsPage> {
    const after = readCursor(cursor, [NUMBER]);
    return this.database.read(session, async (tx) => {
      const rows = await entryRows(tx)
        .innerJoin('app.notifications as n', 'n.event_id', 'e.id')
        .select([
          'n.id as notification_id',
          'n.kind as reason',
          'n.read_at',
          'e.workspace_id',
        ])
        .$if(after !== null, (q) => q.where('e.id', '<', Number(after![0])))
        .orderBy('e.id', 'desc')
        .limit(limit + 1)
        .execute();
      const { unread } = await tx
        .selectFrom('app.notifications as n')
        .innerJoin('app.activity_events as e', 'e.id', 'n.event_id')
        .where('n.read_at', 'is', null)
        .select(sql<number>`count(*)::int`.as('unread'))
        .executeTakeFirstOrThrow();
      const page = toPage(
        rows,
        limit,
        ({ id }) => [id],
        (row) => ({
          id: row.notification_id,
          kind: row.reason,
          workspaceId: row.workspace_id,
          readAt: row.read_at?.toISOString() ?? null,
          entry: toEntry(row),
        }),
      );
      return { ...page, unread };
    });
  }

  async read(session: Session, { ids }: ReadNotifications): Promise<void> {
    await this.as(session, (tx) =>
      tx
        .updateTable('app.notifications')
        .set({ read_at: sql<Date>`now()` })
        .where('profile_id', '=', session.profileId)
        .where('read_at', 'is', null)
        .$if(ids !== undefined, (q) => q.where('id', 'in', ids!))
        .execute(),
    );
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }
}

function entryRows(tx: Tx) {
  return tx
    .selectFrom('app.activity_events as e')
    .leftJoin('app.profiles as a', 'a.id', 'e.actor_profile_id')
    .leftJoin('app.clients as c', 'c.id', 'e.actor_client_id')
    .leftJoin('app.profiles as t', (join) =>
      join.on(sql<boolean>`t.id = (e.data->>'profileId')::uuid`),
    )
    .leftJoin('app.projects as j', 'j.id', 'e.project_id')
    .leftJoin('app.pieces as p', 'p.id', 'e.piece_id')
    .select([
      'e.id',
      'e.type',
      'e.data',
      'e.actor_kind',
      'e.actor_profile_id',
      'e.actor_client_id',
      'a.full_name as person_name',
      'c.name as client_name',
      't.id as target_id',
      't.full_name as target_name',
      'e.project_id',
      'j.name as project_name',
      'e.piece_id',
      'p.title as piece_title',
      'e.created_at',
    ]);
}

type EntryRow = Awaited<
  ReturnType<ReturnType<typeof entryRows>['executeTakeFirstOrThrow']>
>;

function toEntry(row: EntryRow): ActivityEntry {
  return {
    id: row.id,
    type: row.type,
    data: row.data,
    actor: {
      kind: row.actor_kind,
      id: row.actor_client_id ?? row.actor_profile_id,
      fullName: row.client_name ?? row.person_name,
    },
    target: toPerson(row.target_id, row.target_name),
    project: row.project_id
      ? { id: row.project_id, name: row.project_name ?? '' }
      : null,
    piece: row.piece_id
      ? { id: row.piece_id, title: row.piece_title ?? '' }
      : null,
    createdAt: row.created_at.toISOString(),
  };
}
