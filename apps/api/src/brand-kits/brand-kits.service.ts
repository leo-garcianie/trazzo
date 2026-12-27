import { HttpStatus, Injectable } from '@nestjs/common';
import type {
  BrandKit,
  CreateBrandKit,
  MemberRole,
  UpdateBrandKit,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Session } from '../access/session.js';
import { DatabaseService } from '../database/database.service.js';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { findFile, requireReadyFile, toFile } from '../files/files.service.js';
import { conflict } from '../projects/piece-moves.js';
import { notFound, requireRole } from '../workspaces/roles.js';

@Injectable()
export class BrandKitsService {
  constructor(private readonly database: DatabaseService) {}

  list(session: Session, workspaceId: string): Promise<BrandKit[]> {
    return this.database.read(session, async (tx) => {
      await requireRole(tx, workspaceId, session.profileId, 'viewer');
      const rows = await kitRows(tx)
        .where('workspace_id', '=', workspaceId)
        .orderBy('name')
        .execute();
      return Promise.all(rows.map((row) => toKit(tx, row)));
    });
  }

  create(
    session: Session,
    workspaceId: string,
    { name, logoFileId, colors, voice }: CreateBrandKit,
  ): Promise<BrandKit> {
    return this.as(session, async (tx) => {
      await requireRole(tx, workspaceId, session.profileId, 'editor');
      await requireLogo(tx, workspaceId, logoFileId);
      const created = await tx
        .insertInto('app.brand_kits')
        .values({
          workspace_id: workspaceId,
          name,
          logo_file_id: logoFileId,
          colors: colors && JSON.stringify(colors),
          voice,
        })
        .onConflict((c) => c.columns(['workspace_id', 'name']).doNothing())
        .returning('id')
        .executeTakeFirst();
      if (!created) throw nameTaken();
      return toKit(tx, await findKit(tx, created.id));
    });
  }

  update(
    session: Session,
    id: string,
    { name, logoFileId, colors, voice }: UpdateBrandKit,
  ): Promise<BrandKit> {
    return this.as(session, async (tx) => {
      const { workspace_id } = await editableKit(tx, session, id);
      await requireLogo(tx, workspace_id, logoFileId);
      if (name !== undefined) {
        const taken = await kitRows(tx)
          .where('workspace_id', '=', workspace_id)
          .where('name', '=', name)
          .where('id', '<>', id)
          .executeTakeFirst();
        if (taken) throw nameTaken();
      }
      await tx
        .updateTable('app.brand_kits')
        .set({
          name,
          logo_file_id: logoFileId,
          colors: colors && JSON.stringify(colors),
          voice,
          updated_at: sql<Date>`now()`,
        })
        .where('id', '=', id)
        .execute();
      return toKit(tx, await findKit(tx, id));
    });
  }

  /** Its projects stay, without a kit. */
  async delete(session: Session, id: string): Promise<void> {
    await this.as(session, async (tx) => {
      await editableKit(tx, session, id);
      await tx.deleteFrom('app.brand_kits').where('id', '=', id).execute();
    });
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }
}

function kitRows(tx: Tx) {
  return tx
    .selectFrom('app.brand_kits')
    .select([
      'id',
      'workspace_id',
      'name',
      'logo_file_id',
      'colors',
      'voice',
      'updated_at',
    ]);
}

/** The row permissions decide who finds it. */
export async function findKit(tx: Tx, id: string) {
  const kit = await kitRows(tx).where('id', '=', id).executeTakeFirst();
  if (!kit) throw notFound('Brand kit');
  return kit;
}

async function editableKit(tx: Tx, { profileId }: Session, id: string) {
  const least: MemberRole = 'editor';
  const kit = await findKit(tx, id);
  await requireRole(tx, kit.workspace_id, profileId, least);
  return kit;
}

async function toKit(
  tx: Tx,
  row: Awaited<ReturnType<typeof findKit>>,
): Promise<BrandKit> {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    logo: row.logo_file_id
      ? toFile(await findFile(tx, row.logo_file_id))
      : null,
    colors: row.colors,
    voice: row.voice,
    updatedAt: row.updated_at.toISOString(),
  };
}

async function requireLogo(
  tx: Tx,
  workspaceId: string,
  fileId: string | null | undefined,
) {
  if (!fileId) return;
  const file = await requireReadyFile(tx, fileId, { workspaceId });
  // A file of a project goes away with it, and would take the logo along.
  if (file.mime_type.startsWith('image/') && !file.project_id) return;
  throw new AppError(
    HttpStatus.BAD_REQUEST,
    'request.invalid',
    'The logo must be an image of the workspace',
  );
}

function nameTaken() {
  return conflict('brand_kit.name_taken', 'There is a kit with that name');
}
