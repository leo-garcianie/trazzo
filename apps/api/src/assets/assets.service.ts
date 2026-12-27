import { Injectable } from '@nestjs/common';
import type {
  Asset,
  CreateAsset,
  Creative,
  ListCreatives,
  Page,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Session } from '../access/session.js';
import { recordActivity } from '../activity/record.js';
import { DatabaseService } from '../database/database.service.js';
import { DATE, readCursor, toPage, UUID } from '../database/pages.js';
import type { Tx } from '../database/schema.js';
import { requireReadyFile } from '../files/files.service.js';
import { editablePiece, readablePiece } from '../projects/piece-access.js';
import {
  backToDraft,
  conflict,
  settleReview,
} from '../projects/piece-moves.js';
import { notFound, requireRole } from '../workspaces/roles.js';
import { readAssets } from './read-assets.js';

type Editable = Awaited<ReturnType<typeof editablePiece>>;

@Injectable()
export class AssetsService {
  constructor(private readonly database: DatabaseService) {}

  list(session: Session, pieceId: string): Promise<Asset[]> {
    return this.database.read(session, async (tx) => {
      await readablePiece(tx, pieceId, session.profileId);
      return readAssets(tx, { pieceId });
    });
  }

  /** Every creative of the active projects, the newest first. */
  creatives(
    session: Session,
    workspaceId: string,
    { format, cursor, limit }: ListCreatives,
  ): Promise<Page<Creative>> {
    const after = readCursor(cursor, [DATE, UUID]);
    return this.database.read(session, async (tx) => {
      await requireRole(tx, workspaceId, session.profileId, 'viewer');
      const rows = await tx
        .selectFrom('app.assets as a')
        .innerJoin('app.pieces as p', 'p.id', 'a.piece_id')
        .innerJoin('app.projects as j', 'j.id', 'p.project_id')
        .where('j.workspace_id', '=', workspaceId)
        .where('j.deleted_at', 'is', null)
        .where('j.archived_at', 'is', null)
        .where('p.deleted_at', 'is', null)
        .where('p.kind', '=', 'creative')
        .$if(format !== undefined, (q) => q.where('a.format', '=', format!))
        .$if(after !== null, (q) =>
          q.where(
            sql<boolean>`(a.created_at, a.id) < (${after![0]}::timestamptz, ${after![1]}::uuid)`,
          ),
        )
        .orderBy('a.created_at', 'desc')
        .orderBy('a.id', 'desc')
        .limit(limit + 1)
        .select([
          'a.id',
          sql<string>`a.created_at::text`.as('place'),
          'p.id as piece_id',
          'p.title',
          'p.status',
          'j.id as project_id',
          'j.name',
        ])
        .execute();
      const assets = new Map(
        (await readAssets(tx, { ids: rows.map(({ id }) => id) })).map(
          (asset) => [asset.id, asset],
        ),
      );
      return toPage(
        rows,
        limit,
        (row) => [row.place, row.id],
        (row) => ({
          asset: assets.get(row.id)!,
          piece: { id: row.piece_id, title: row.title, status: row.status },
          project: { id: row.project_id, name: row.name },
        }),
      );
    });
  }

  create(
    session: Session,
    pieceId: string,
    { fileId, name, format }: CreateAsset,
  ): Promise<Asset> {
    return this.change(session, pieceId, async (tx, context) => {
      const { piece, where } = context;
      if (piece.kind !== 'creative' && piece.kind !== 'files') {
        throw conflict('piece.no_files', 'This piece is made of text');
      }
      const { id } = await tx
        .insertInto('app.assets')
        .values({
          piece_id: pieceId,
          name,
          format,
          position: sql<number>`(select coalesce(max(position), 0) + 1
            from app.assets where piece_id = ${pieceId})`,
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      await addVersion(tx, session, context, id, fileId);
      await recordActivity(tx, where, 'asset.created', { assetId: id });
      return id;
    });
  }

  async addVersion(
    session: Session,
    assetId: string,
    fileId: string,
  ): Promise<Asset> {
    const pieceId = await this.pieceOf(session, assetId);
    return this.change(session, pieceId, async (tx, context) => {
      await lockAsset(tx, assetId);
      await addVersion(tx, session, context, assetId, fileId);
      // What was approved was the version before.
      await tx
        .updateTable('app.reviews')
        .set({ superseded_at: sql<Date>`now()` })
        .where('superseded_at', 'is', null)
        .where('asset_version_id', 'in', (eb) =>
          eb
            .selectFrom('app.asset_versions')
            .where('asset_id', '=', assetId)
            .select('id'),
        )
        .execute();
      await tx
        .updateTable('app.assets')
        .set({ status: 'pending' })
        .where('id', '=', assetId)
        .execute();
      const event = 'asset.version_added';
      await recordActivity(tx, context.where, event, { assetId });
      return assetId;
    });
  }

  async delete(session: Session, assetId: string): Promise<void> {
    const pieceId = await this.pieceOf(session, assetId);
    await this.change(session, pieceId, async (tx, { piece, where }) => {
      await tx.deleteFrom('app.assets').where('id', '=', assetId).execute();
      await recordActivity(tx, where, 'asset.deleted', { assetId });
      // It may have been the only one without an answer.
      if (piece.status === 'in_review') await settleReview(tx, piece, where);
      return null;
    });
  }

  private pieceOf(session: Session, assetId: string) {
    return this.as(session, async (tx) => {
      const asset = await tx
        .selectFrom('app.assets')
        .where('id', '=', assetId)
        .select('piece_id')
        .executeTakeFirst();
      if (!asset) throw notFound('Asset');
      return asset.piece_id;
    });
  }

  /** Changes what a piece holds. An approved one goes back to the drafts. */
  private change<Id extends string | null>(
    session: Session,
    pieceId: string,
    run: (tx: Tx, context: Editable) => Promise<Id>,
  ): Promise<Id extends string ? Asset : null> {
    return this.as(session, async (tx) => {
      const context = await editablePiece(tx, pieceId, session.profileId);
      const { piece, where } = context;
      if (piece.status === 'delivered') {
        throw conflict('piece.delivered', 'Reopen the piece to change it');
      }
      const id = await run(tx, context);
      if (piece.status === 'approved') await backToDraft(tx, piece, where);
      const [asset] = id ? await readAssets(tx, { ids: [id] }) : [null];
      return asset as Id extends string ? Asset : null;
    });
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }
}

async function lockAsset(tx: Tx, id: string) {
  const asset = await tx
    .selectFrom('app.assets')
    .where('id', '=', id)
    .select('id')
    .forUpdate()
    .executeTakeFirst();
  if (!asset) throw notFound('Asset');
}

async function addVersion(
  tx: Tx,
  { profileId }: Session,
  { project }: Editable,
  assetId: string,
  fileId: string,
) {
  const { workspaceId, id: projectId } = project;
  await requireReadyFile(tx, fileId, { workspaceId, projectId });
  await tx
    .insertInto('app.asset_versions')
    .values({
      asset_id: assetId,
      number: sql<number>`(select coalesce(max(number), 0) + 1
        from app.asset_versions where asset_id = ${assetId})`,
      file_id: fileId,
      created_by: profileId,
    })
    .execute();
}
