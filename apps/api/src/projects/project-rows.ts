import type { MemberRole, Project, ProjectState } from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Tx } from '../database/schema.js';
import { toCover } from './cover.js';
import { toPerson } from './person.js';

export const STATE = sql<ProjectState>`case
  when p.deleted_at is not null then 'deleted'
  when p.archived_at is not null then 'archived'
  else 'active' end`;

export function projectRows(tx: Tx) {
  return tx
    .selectFrom('app.projects as p')
    .leftJoin('app.profiles as l', 'l.id', 'p.lead_id')
    .leftJoin('app.project_budgets as b', 'b.project_id', 'p.id')
    .leftJoinLateral(
      (eb) => {
        const count = (status: string) =>
          sql<number>`(count(*) filter (where status = ${sql.lit(status)}))::int`;
        return eb
          .selectFrom('app.pieces')
          .whereRef('project_id', '=', 'p.id')
          .where('deleted_at', 'is', null)
          .select([
            count('draft').as('draft'),
            count('in_review').as('in_review'),
            count('approved').as('approved'),
            count('delivered').as('delivered'),
          ])
          .as('c');
      },
      (join) => join.onTrue(),
    )
    .select([
      'p.id',
      'p.workspace_id',
      'p.name',
      'p.template',
      'p.cover_key',
      'p.background_key',
      'p.cover_file_id',
      'p.lead_id',
      'l.full_name as lead_name',
      'p.due_on',
      'p.content_locale',
      'p.brand_kit_id',
      'p.requires_client_approval',
      'p.deleted_at',
      STATE.as('state'),
      'b.amount_minor',
      'b.currency',
      'c.draft',
      'c.in_review',
      'c.approved',
      'c.delivered',
    ]);
}

type ProjectRow = Awaited<
  ReturnType<ReturnType<typeof projectRows>['executeTakeFirstOrThrow']>
>;

export function toProject(row: ProjectRow, role: MemberRole): Project {
  const budget =
    row.amount_minor === null || row.currency === null
      ? null
      : { amountMinor: row.amount_minor, currency: row.currency };
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    template: row.template,
    cover: toCover(row),
    lead: toPerson(row.lead_id, row.lead_name),
    dueOn: row.due_on,
    contentLocale: row.content_locale,
    brandKitId: row.brand_kit_id,
    requiresClientApproval: row.requires_client_approval,
    state: row.state,
    deletedAt: row.deleted_at?.toISOString() ?? null,
    pieces: {
      draft: row.draft ?? 0,
      in_review: row.in_review ?? 0,
      approved: row.approved ?? 0,
      delivered: row.delivered ?? 0,
    },
    ...(role === 'viewer' ? {} : { budget }),
  };
}
