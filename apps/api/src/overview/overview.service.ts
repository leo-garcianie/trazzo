import { Injectable } from '@nestjs/common';
import type { FoundFile, Home, SearchResults } from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Session } from '../access/session.js';
import { DatabaseService } from '../database/database.service.js';
import type { Tx } from '../database/schema.js';
import { toFile } from '../files/files.service.js';
import { toCover } from '../projects/cover.js';
import { pieceRows, toPiece } from '../projects/piece-rows.js';
import { projectRows, STATE, toProject } from '../projects/project-rows.js';
import { requireRole } from '../workspaces/roles.js';

const HOME = { projects: 6, toReview: 20, files: 8 };
const FOUND = 10;
const EXCERPT_LENGTH = 160;

/** What crosses projects: the first screen and the search. */
@Injectable()
export class OverviewService {
  constructor(private readonly database: DatabaseService) {}

  home(session: Session, workspaceId: string): Promise<Home> {
    const { profileId } = session;
    return this.as(session, async (tx) => {
      const role = await requireRole(tx, workspaceId, profileId, 'viewer');
      const projects = await projectRows(tx)
        .where('p.workspace_id', '=', workspaceId)
        .where(sql<string>`${STATE}`, '=', 'active')
        // A project changes when its pieces do.
        .orderBy(
          sql`greatest(p.updated_at, (select max(updated_at)
            from app.pieces where project_id = p.id))`,
          'desc',
        )
        .orderBy('p.id')
        .limit(HOME.projects)
        .execute();
      const toReview = await pieceRows(tx)
        .innerJoin('app.projects as j', 'j.id', 'p.project_id')
        .where('j.workspace_id', '=', workspaceId)
        .where('j.deleted_at', 'is', null)
        .where('j.archived_at', 'is', null)
        .where('p.deleted_at', 'is', null)
        .where('p.status', '=', 'in_review')
        .orderBy('p.due_on', (order) => order.asc().nullsLast())
        .orderBy('p.updated_at')
        .limit(HOME.toReview)
        .select('j.name as project_name')
        .execute();
      const files = await fileRows(tx, workspaceId).limit(HOME.files).execute();
      return {
        projects: projects.map((row) => toProject(row, role)),
        toReview: toReview.map((row) => ({
          piece: toPiece(row, role),
          project: { id: row.project_id, name: row.project_name },
        })),
        files: files.map(toFoundFile),
      };
    });
  }

  search(
    session: Session,
    workspaceId: string,
    q: string,
  ): Promise<SearchResults> {
    // What the person writes is text, never a pattern.
    const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    return this.as(session, async (tx) => {
      await requireRole(tx, workspaceId, session.profileId, 'viewer');
      const projects = await tx
        .selectFrom('app.projects as p')
        .where('p.workspace_id', '=', workspaceId)
        .where('p.deleted_at', 'is', null)
        .where('p.name', 'ilike', pattern)
        .orderBy('p.updated_at', 'desc')
        .limit(FOUND)
        .select([
          'p.id',
          'p.name',
          'p.cover_key',
          'p.background_key',
          'p.cover_file_id',
          STATE.as('state'),
        ])
        .execute();
      const pieces = await tx
        .selectFrom('app.pieces as p')
        .innerJoin('app.projects as j', 'j.id', 'p.project_id')
        .leftJoin('app.documents as d', 'd.piece_id', 'p.id')
        .where('j.workspace_id', '=', workspaceId)
        .where('j.deleted_at', 'is', null)
        .where('p.deleted_at', 'is', null)
        .where((eb) =>
          eb.or([
            eb('p.title', 'ilike', pattern),
            eb('d.search_text', 'ilike', pattern),
          ]),
        )
        // Those with it in the title go first.
        .orderBy(sql`p.title ilike ${pattern}`, 'desc')
        .orderBy('p.updated_at', 'desc')
        .limit(FOUND)
        .select([
          'p.id',
          'p.title',
          'p.kind',
          'p.status',
          'j.id as project_id',
          'j.name',
          sql<string | null>`case when d.search_text ilike ${pattern}
            then substr(d.search_text,
              greatest(1, strpos(lower(d.search_text), lower(${q})) - 40),
              ${sql.lit(EXCERPT_LENGTH)}) end`.as('excerpt'),
        ])
        .execute();
      const files = await fileRows(tx, workspaceId)
        .where('f.name', 'ilike', pattern)
        .limit(FOUND)
        .execute();
      return {
        projects: projects.map((row) => ({
          id: row.id,
          name: row.name,
          state: row.state,
          cover: toCover(row),
        })),
        pieces: pieces.map(({ project_id, name, excerpt, ...piece }) => ({
          piece,
          project: { id: project_id, name },
          excerpt,
        })),
        files: files.map(toFoundFile),
      };
    });
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }
}

/** The current version of each file, the newest first. */
function fileRows(tx: Tx, workspaceId: string) {
  return tx
    .selectFrom('app.asset_versions as v')
    .innerJoin('app.assets as a', 'a.id', 'v.asset_id')
    .innerJoin('app.files as f', 'f.id', 'v.file_id')
    .innerJoin('app.pieces as p', 'p.id', 'a.piece_id')
    .innerJoin('app.projects as j', 'j.id', 'p.project_id')
    .where('j.workspace_id', '=', workspaceId)
    .where('j.deleted_at', 'is', null)
    .where('p.deleted_at', 'is', null)
    .where(
      sql<boolean>`v.number = (select max(number) from app.asset_versions
        where asset_id = v.asset_id)`,
    )
    .orderBy('v.created_at', 'desc')
    .orderBy('v.id')
    .select([
      'f.id',
      'f.name',
      'f.mime_type',
      'f.size_bytes',
      'f.width',
      'f.height',
      'p.id as piece_id',
      'p.title',
      'j.id as project_id',
      'j.name as project_name',
    ]);
}

function toFoundFile(
  row: Awaited<
    ReturnType<ReturnType<typeof fileRows>['executeTakeFirstOrThrow']>
  >,
): FoundFile {
  return {
    file: toFile(row),
    piece: { id: row.piece_id, title: row.title },
    project: { id: row.project_id, name: row.project_name },
  };
}
