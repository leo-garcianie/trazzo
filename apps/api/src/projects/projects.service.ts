import { HttpStatus, Injectable } from '@nestjs/common';
import {
  TEMPLATE_COVERS,
  type CreateProject,
  type MemberRole,
  type Plan,
  type Project,
  type ProjectState,
  type UpdateProject,
} from '@trazzo/contracts';
import { sql, type UpdateObject } from 'kysely';
import type { Session } from '../access/session.js';
import { recordActivity } from '../activity/record.js';
import { PLANS } from '../billing/plans.js';
import { findKit } from '../brand-kits/brand-kits.service.js';
import { DatabaseService } from '../database/database.service.js';
import type { Database, Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { once } from '../idempotency/once.js';
import { notFound, requireRole } from '../workspaces/roles.js';
import { addPieces, currencyOf } from './add-pieces.js';
import { coverColumns } from './cover.js';
import { editableProject, requireMember } from './project-access.js';
import { projectRows, STATE, toProject } from './project-rows.js';
import { TEMPLATES } from './templates.js';

@Injectable()
export class ProjectsService {
  constructor(private readonly database: DatabaseService) {}

  list(
    session: Session,
    workspaceId: string,
    state: ProjectState,
  ): Promise<Project[]> {
    return this.database.read(session, async (tx) => {
      const role = await requireRole(
        tx,
        workspaceId,
        session.profileId,
        'viewer',
      );
      const rows = await projectRows(tx)
        .where('p.workspace_id', '=', workspaceId)
        .where(sql<string>`${STATE}`, '=', state)
        .orderBy('p.created_at', 'desc')
        .orderBy('p.id')
        .execute();
      return rows.map((row) => toProject(row, role));
    });
  }

  get(session: Session, id: string): Promise<Project> {
    return this.database.read(session, (tx) => readProject(tx, session, id));
  }

  create(
    session: Session,
    workspaceId: string,
    project: CreateProject,
    key?: string,
  ): Promise<Project> {
    const { profileId } = session;
    return this.as(session, async (tx) => {
      await requireRole(tx, workspaceId, profileId, 'editor');
      const request = { profileId, key, action: 'project.create' };
      return once(tx, { ...request, workspaceId, project }, async () => {
        await requireProjectRoom(tx, workspaceId);
        await requireMember(tx, workspaceId, project.leadId);
        await requireKit(tx, workspaceId, project.brandKitId);
        const template = TEMPLATES[project.template];
        const locale = project.contentLocale ?? (await myLocale(tx, profileId));
        const { id } = await tx
          .insertInto('app.projects')
          .values({
            workspace_id: workspaceId,
            name: project.name,
            template: project.template,
            ...(await coverColumns(
              tx,
              workspaceId,
              project.cover ?? TEMPLATE_COVERS[project.template],
            )),
            lead_id: project.leadId,
            due_on: project.dueOn,
            content_locale: locale,
            brand_kit_id: project.brandKitId,
            requires_client_approval: project.requiresClientApproval,
            created_by: profileId,
          })
          .returning('id')
          .executeTakeFirstOrThrow();
        await saveBudget(tx, id, workspaceId, project.budgetMinor);
        await addPieces(
          tx,
          { id, workspaceId },
          profileId,
          template.pieces.map(({ kind, title }) => ({
            kind,
            title: title[locale],
          })),
        );
        await recordActivity(
          tx,
          { workspaceId, profileId, projectId: id },
          'project.created',
          {},
        );
        return readProject(tx, session, id);
      });
    });
  }

  update(
    session: Session,
    id: string,
    changes: UpdateProject,
  ): Promise<Project> {
    const { profileId } = session;
    return this.as(session, async (tx) => {
      const { workspaceId } = await editableProject(tx, id, profileId);
      await requireMember(tx, workspaceId, changes.leadId);
      await requireKit(tx, workspaceId, changes.brandKitId);
      await tx
        .updateTable('app.projects')
        .set({
          name: changes.name,
          ...(changes.cover &&
            (await coverColumns(tx, workspaceId, changes.cover))),
          lead_id: changes.leadId,
          due_on: changes.dueOn,
          content_locale: changes.contentLocale,
          brand_kit_id: changes.brandKitId,
          requires_client_approval: changes.requiresClientApproval,
          updated_at: sql<Date>`now()`,
        })
        .where('id', '=', id)
        .execute();
      await saveBudget(tx, id, workspaceId, changes.budgetMinor);
      await recordActivity(
        tx,
        { workspaceId, profileId, projectId: id },
        'project.updated',
        { fields: Object.keys(changes) },
      );
      return readProject(tx, session, id);
    });
  }

  archive(session: Session, id: string): Promise<Project> {
    return this.changeState(session, id, 'editor', async (tx, project) => {
      if (project.state === 'archived') return null;
      if (project.state === 'deleted') throw notFound('Project');
      await setState(tx, id, { archived_at: sql<Date>`now()` });
      return 'project.archived';
    });
  }

  restore(session: Session, id: string): Promise<Project> {
    return this.changeState(session, id, 'editor', async (tx, project) => {
      if (project.state === 'active') return null;
      if (project.state === 'deleted') {
        await requireRole(tx, project.workspaceId, session.profileId, 'owner');
      }
      await requireProjectRoom(tx, project.workspaceId);
      await setState(tx, id, { archived_at: null, deleted_at: null });
      return 'project.restored';
    });
  }

  async delete(session: Session, id: string): Promise<void> {
    await this.changeState(session, id, 'owner', async (tx, project) => {
      if (project.state === 'deleted') return null;
      await setState(tx, id, { deleted_at: sql<Date>`now()` });
      return 'project.deleted';
    });
  }

  private changeState(
    session: Session,
    id: string,
    least: MemberRole,
    change: (
      tx: Tx,
      project: Project,
    ) => Promise<
      'project.archived' | 'project.restored' | 'project.deleted' | null
    >,
  ): Promise<Project> {
    const { profileId } = session;
    return this.as(session, async (tx) => {
      const before = await readProject(tx, session, id);
      const { workspaceId } = before;
      await requireRole(tx, workspaceId, profileId, least);
      const event = await change(tx, before);
      if (!event) return before;
      const where = { workspaceId, profileId, projectId: id };
      await recordActivity(tx, where, event, {});
      return readProject(tx, session, id);
    });
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }
}

async function readProject(tx: Tx, { profileId }: Session, id: string) {
  const row = await projectRows(tx).where('p.id', '=', id).executeTakeFirst();
  if (!row) throw notFound('Project');
  const role = await requireRole(tx, row.workspace_id, profileId, 'viewer');
  return toProject(row, role);
}

async function setState(
  tx: Tx,
  id: string,
  state: UpdateObject<Database, 'app.projects'>,
) {
  await tx
    .updateTable('app.projects')
    .set(state)
    .where('id', '=', id)
    .execute();
}

/** Undefined leaves it as it is; null takes it away. */
async function saveBudget(
  tx: Tx,
  projectId: string,
  workspaceId: string,
  amount: number | null | undefined,
) {
  if (amount === undefined) return;
  if (amount === null) {
    await tx
      .deleteFrom('app.project_budgets')
      .where('project_id', '=', projectId)
      .execute();
    return;
  }
  await tx
    .insertInto('app.project_budgets')
    .values({
      project_id: projectId,
      amount_minor: amount,
      currency: await currencyOf(tx, workspaceId),
    })
    .onConflict((conflict) =>
      conflict.column('project_id').doUpdateSet({ amount_minor: amount }),
    )
    .execute();
}

async function myLocale(tx: Tx, profileId: string) {
  const { locale } = await tx
    .selectFrom('app.profiles')
    .where('id', '=', profileId)
    .select('locale')
    .executeTakeFirstOrThrow();
  return locale;
}

async function requireProjectRoom(tx: Tx, workspaceId: string) {
  // One at a time per workspace: two requests cannot take the last place.
  await sql`select pg_advisory_xact_lock(hashtextextended(${`projects:${workspaceId}`}, 0))`.execute(
    tx,
  );
  const {
    rows: [{ plan }],
  } = await sql<{
    plan: Plan;
  }>`select app.workspace_plan(${workspaceId}) as plan`.execute(tx);
  const limit = PLANS[plan].activeProjects;
  if ((await activeProjects(tx, workspaceId)) >= limit) {
    throw new AppError(
      HttpStatus.PAYMENT_REQUIRED,
      'plan.projects_limit',
      'The plan has no room for more active projects',
      { plan, limit },
    );
  }
}

export async function activeProjects(tx: Tx, workspaceId: string) {
  const { active } = await tx
    .selectFrom('app.projects')
    .where('workspace_id', '=', workspaceId)
    .where('archived_at', 'is', null)
    .where('deleted_at', 'is', null)
    .select(sql<number>`count(*)::int`.as('active'))
    .executeTakeFirstOrThrow();
  return active;
}

/** The kit has to be from the same workspace. */
async function requireKit(
  tx: Tx,
  workspaceId: string,
  id: string | null | undefined,
) {
  if (!id) return;
  const kit = await findKit(tx, id);
  if (kit.workspace_id !== workspaceId) throw notFound('Brand kit');
}
