import { Injectable } from '@nestjs/common';
import {
  plainText,
  type Brief,
  type Document,
  type DocumentContent,
  type DocumentVersion,
  type DocumentVersionDetail,
  type SaveDocument,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Session } from '../access/session.js';
import { recordActivity } from '../activity/record.js';
import { DatabaseService } from '../database/database.service.js';
import type { Tx } from '../database/schema.js';
import { toCover } from '../projects/cover.js';
import { toPerson } from '../projects/person.js';
import { editablePiece, readablePiece } from '../projects/piece-access.js';
import { conflict, loseApproval } from '../projects/piece-moves.js';
import { pieceRows, toPiece } from '../projects/piece-rows.js';
import { notFound, requireRole } from '../workspaces/roles.js';
import { saveVersion } from './save-version.js';
import { moveRange } from './text-range.js';

const TURN = sql<Date>`now() + interval '60 seconds'`;
const EXCERPT_LENGTH = 200;

type Editable = Awaited<ReturnType<typeof editablePiece>>;

@Injectable()
export class DocumentsService {
  constructor(private readonly database: DatabaseService) {}

  briefs(session: Session, workspaceId: string): Promise<Brief[]> {
    const { profileId } = session;
    return this.database.read(session, async (tx) => {
      const role = await requireRole(tx, workspaceId, profileId, 'viewer');
      const rows = await pieceRows(tx)
        .innerJoin('app.projects as project', 'project.id', 'p.project_id')
        .innerJoin('app.documents as d', 'd.piece_id', 'p.id')
        .where('project.workspace_id', '=', workspaceId)
        .where('project.deleted_at', 'is', null)
        .where('project.archived_at', 'is', null)
        .where('p.deleted_at', 'is', null)
        .where('p.kind', '=', 'brief')
        .select([
          'project.name as project_name',
          'project.cover_key',
          'project.background_key',
          'project.cover_file_id',
          'd.updated_at as written_at',
          sql<string>`left(d.search_text, ${EXCERPT_LENGTH})`.as('excerpt'),
        ])
        .orderBy('d.updated_at', 'desc')
        .orderBy('p.id')
        .execute();
      return rows.map((row) => ({
        piece: toPiece(row, role),
        project: {
          id: row.project_id,
          name: row.project_name,
          cover: toCover(row),
        },
        excerpt: row.excerpt,
        updatedAt: row.written_at.toISOString(),
      }));
    });
  }

  get(session: Session, pieceId: string): Promise<Document> {
    return this.database.read(session, async (tx) => {
      await readablePiece(tx, pieceId, session.profileId);
      return readDocument(tx, pieceId);
    });
  }

  /** Takes the turn to write, if nobody else has it. */
  lock(session: Session, pieceId: string): Promise<Document> {
    return this.edit(session, pieceId, async (tx, _context, { isMine }) => {
      // Whoever wrote before may have left without giving the turn back.
      // Whoever only keeps the turn is still in the middle of a version.
      if (!isMine) await saveVersion(tx, pieceId);
      await tx
        .updateTable('app.documents')
        .set({ editing_by: session.profileId, editing_until: TURN })
        .where('piece_id', '=', pieceId)
        .execute();
    });
  }

  async unlock(session: Session, pieceId: string): Promise<void> {
    await this.as(session, async (tx) => {
      await readablePiece(tx, pieceId, session.profileId, 'editor');
      const released = await tx
        .updateTable('app.documents')
        .set({ editing_by: null, editing_until: null })
        .where('piece_id', '=', pieceId)
        .where('editing_by', '=', session.profileId)
        .returning('piece_id')
        .executeTakeFirst();
      if (released) await saveVersion(tx, pieceId);
    });
  }

  save(
    session: Session,
    pieceId: string,
    { revision, content }: SaveDocument,
  ): Promise<Document> {
    return this.edit(session, pieceId, async (tx, context, current) => {
      if (current.revision !== revision) {
        throw conflict(
          'document.revision_conflict',
          'Document was changed by someone else',
          { revision: current.revision },
        );
      }
      await this.write(tx, session, context, content);
    });
  }

  versions(session: Session, pieceId: string): Promise<DocumentVersion[]> {
    return this.database.read(session, async (tx) => {
      await readablePiece(tx, pieceId, session.profileId);
      const rows = await versionRows(tx)
        .where('v.piece_id', '=', pieceId)
        .orderBy('v.number', 'desc')
        .execute();
      return rows.map(toVersion);
    });
  }

  version(session: Session, id: string): Promise<DocumentVersionDetail> {
    return this.database.read(session, async (tx) => {
      const row = await findVersion(tx, id);
      await readablePiece(tx, row.piece_id, session.profileId);
      return { ...toVersion(row), content: row.content };
    });
  }

  async restore(session: Session, id: string): Promise<Document> {
    const version = await this.as(session, (tx) => findVersion(tx, id));
    const pieceId = version.piece_id;
    return this.edit(session, pieceId, async (tx, context) => {
      await saveVersion(tx, pieceId);
      await this.write(tx, session, context, version.content);
      await tx
        .insertInto('app.document_versions')
        .values({
          piece_id: pieceId,
          number: sql<number>`(select max(number) + 1
            from app.document_versions where piece_id = ${pieceId})`,
          content: version.content,
          restored_from: id,
          created_by: session.profileId,
        })
        .execute();
      // Nobody stays writing after this.
      await tx
        .updateTable('app.documents')
        .set({ editing_by: null, editing_until: null })
        .where('piece_id', '=', pieceId)
        .execute();
    });
  }

  private async write(
    tx: Tx,
    { profileId }: Session,
    { piece, where }: Editable,
    content: DocumentContent,
  ) {
    const text = plainText(content);
    await moveComments(tx, piece.id, text);
    await tx
      .updateTable('app.documents')
      .set({
        content,
        search_text: text,
        revision: sql<number>`revision + 1`,
        updated_by: profileId,
        updated_at: sql<Date>`now()`,
        editing_by: profileId,
        editing_until: TURN,
      })
      .where('piece_id', '=', piece.id)
      .execute();
    if (piece.status === 'approved') await loseApproval(tx, piece, where);
    // It saves every few seconds: once an hour is enough for the history.
    const recent = await tx
      .selectFrom('app.activity_events')
      .where('piece_id', '=', piece.id)
      .where('type', '=', 'document.updated')
      .where('actor_profile_id', '=', profileId)
      .where('created_at', '>', sql<Date>`now() - interval '1 hour'`)
      .select('id')
      .limit(1)
      .executeTakeFirst();
    if (!recent) await recordActivity(tx, where, 'document.updated', {});
  }

  /** Changes a document that nobody else is writing. */
  private edit(
    session: Session,
    pieceId: string,
    run: (
      tx: Tx,
      context: Editable,
      current: { revision: number; isMine: boolean },
    ) => Promise<void>,
  ): Promise<Document> {
    const { profileId } = session;
    return this.as(session, async (tx) => {
      const context = await editablePiece(tx, pieceId, profileId);
      const current = await tx
        .selectFrom('app.documents')
        .where('piece_id', '=', pieceId)
        .select([
          'revision',
          'editing_by',
          sql<boolean>`coalesce(editing_until > now(), false)`.as('taken'),
        ])
        .forUpdate()
        .executeTakeFirst();
      if (!current) throw notFound('Document');
      const isMine = current.taken && current.editing_by === profileId;
      if (current.taken && !isMine) {
        const { editing } = await readDocument(tx, pieceId);
        throw conflict('document.locked', 'Someone else is writing', {
          editing,
        });
      }
      if (context.piece.status === 'delivered') {
        throw conflict('piece.delivered', 'Reopen the piece to change it');
      }
      await run(tx, context, { revision: current.revision, isMine });
      return readDocument(tx, pieceId);
    });
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }
}

/** Comments on a fragment follow it when the text around changes. */
async function moveComments(tx: Tx, pieceId: string, after: string) {
  const threads = await tx
    .selectFrom('app.comment_threads as t')
    .innerJoin('app.documents as d', 'd.piece_id', 't.piece_id')
    .where('t.piece_id', '=', pieceId)
    .where('t.text_start', 'is not', null)
    .select(['t.id', 't.text_start', 't.text_end', 'd.search_text as before'])
    .execute();
  for (const { id, text_start, text_end, before } of threads) {
    const range = { start: text_start!, end: text_end! };
    const moved = moveRange(before, after, range);
    if (moved?.start === range.start && moved.end === range.end) continue;
    await tx
      .updateTable('app.comment_threads')
      .set({ text_start: moved?.start ?? null, text_end: moved?.end ?? null })
      .where('id', '=', id)
      .execute();
  }
}

async function readDocument(tx: Tx, pieceId: string): Promise<Document> {
  const row = await tx
    .selectFrom('app.documents as d')
    .leftJoin('app.profiles as u', 'u.id', 'd.updated_by')
    .leftJoin('app.profiles as e', 'e.id', 'd.editing_by')
    .where('d.piece_id', '=', pieceId)
    .select([
      'd.content',
      'd.revision',
      'd.updated_by',
      'u.full_name as updated_name',
      'd.updated_at',
      'd.editing_by',
      'e.full_name as editing_name',
      sql<boolean>`coalesce(d.editing_until > now(), false)`.as('taken'),
    ])
    .executeTakeFirst();
  if (!row) throw notFound('Document');
  return {
    pieceId,
    content: row.content,
    revision: row.revision,
    updatedBy: toPerson(row.updated_by, row.updated_name),
    updatedAt: row.updated_at.toISOString(),
    editing: row.taken ? toPerson(row.editing_by, row.editing_name) : null,
  };
}

function versionRows(tx: Tx) {
  return tx
    .selectFrom('app.document_versions as v')
    .leftJoin('app.document_versions as r', 'r.id', 'v.restored_from')
    .leftJoin('app.profiles as u', 'u.id', 'v.created_by')
    .select([
      'v.id',
      'v.piece_id',
      'v.number',
      'v.content',
      'v.created_by',
      'u.full_name as created_name',
      'v.created_at',
      'r.number as restored_from',
    ]);
}

async function findVersion(tx: Tx, id: string) {
  const row = await versionRows(tx).where('v.id', '=', id).executeTakeFirst();
  if (!row) throw notFound('Version');
  return row;
}

function toVersion(
  row: Awaited<ReturnType<typeof findVersion>>,
): DocumentVersion {
  return {
    id: row.id,
    number: row.number,
    createdBy: toPerson(row.created_by, row.created_name),
    createdAt: row.created_at.toISOString(),
    restoredFrom: row.restored_from,
  };
}
