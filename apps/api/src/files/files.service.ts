import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import {
  MAX_FILE_BYTES,
  type CompleteFile,
  type CreateFile,
  type File,
  type FileUrl,
  type FileUrls,
  type Upload,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Session } from '../access/session.js';
import { DatabaseService } from '../database/database.service.js';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { editableProject } from '../projects/project-access.js';
import { notFound, requireRole } from '../workspaces/roles.js';
import { FileStorage, LINK_SECONDS } from './file-storage.js';
import { looksLike } from './file-type.js';

const WORKSPACE_BYTES = 200 * 1024 * 1024;
/** All the visits share what the project has. */
const DEMO_BYTES = 20 * 1024 * 1024;

@Injectable()
export class FilesService {
  constructor(
    private readonly database: DatabaseService,
    private readonly storage: FileStorage,
  ) {}

  async create(
    session: Session,
    workspaceId: string,
    file: CreateFile,
  ): Promise<Upload> {
    const { profileId } = session;
    if (file.sizeBytes > MAX_FILE_BYTES) {
      throw tooLarge('file.too_large', 'The limit is 50 MB per file', {
        limitBytes: MAX_FILE_BYTES,
      });
    }
    const id = randomUUID();
    const path = filePath(workspaceId, id);
    await this.as(session, async (tx) => {
      await requireRole(tx, workspaceId, profileId, 'editor');
      if (file.projectId) {
        const project = await editableProject(tx, file.projectId, profileId);
        if (project.workspaceId !== workspaceId) throw notFound('Project');
      }
      await requireRoom(tx, workspaceId, file.sizeBytes);
      await tx
        .insertInto('app.files')
        .values({
          id,
          workspace_id: workspaceId,
          project_id: file.projectId,
          storage_path: path,
          name: file.name,
          mime_type: file.mimeType,
          size_bytes: file.sizeBytes,
          uploaded_by: profileId,
        })
        .execute();
    });
    return { fileId: id, uploadUrl: await this.storage.uploadUrl(path) };
  }

  /** Accepts the file once what was uploaded is what was announced. */
  async complete(
    session: Session,
    id: string,
    size: CompleteFile,
  ): Promise<File> {
    const file = await this.as(session, async (tx) => {
      const found = await findFile(tx, id);
      const { workspace_id } = found;
      await requireRole(tx, workspace_id, session.profileId, 'editor');
      return found;
    });
    if (file.status === 'ready') return toFile(file);

    const uploaded = await this.storage.inspect(file.storage_path);
    if (!uploaded) {
      throw new AppError(
        HttpStatus.CONFLICT,
        'file.not_uploaded',
        'The file has not arrived yet',
      );
    }
    const accepted =
      uploaded.sizeBytes === file.size_bytes &&
      looksLike(file.mime_type, uploaded.head);
    await this.as(session, (tx) =>
      tx
        .updateTable('app.files')
        .set(accepted ? { ...size, status: 'ready' } : { status: 'failed' })
        .where('id', '=', id)
        .execute(),
    );
    if (!accepted) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        'file.rejected',
        'The file is not what it says it is',
      );
    }
    return toFile({ ...file, width: null, height: null, ...size });
  }

  async url(session: Session, id: string, download: boolean): Promise<FileUrl> {
    const file = await this.database.read(session, (tx) => findFile(tx, id));
    return this.link(file, download);
  }

  async urls(session: Session, ids: string[]): Promise<FileUrls> {
    const files = await this.database.read(session, (tx) =>
      tx
        .selectFrom('app.files')
        .where('id', 'in', ids)
        .where('status', '=', 'ready')
        .select(['id', 'storage_path'])
        .execute(),
    );
    const urls = files.map(async ({ id, storage_path }) => [
      id,
      await this.storage.viewUrl(storage_path),
    ]);
    return Object.fromEntries(await Promise.all(urls)) as FileUrls;
  }

  /** For a file that whoever asks was already allowed to see. */
  async link(
    file: Awaited<ReturnType<typeof findFile>>,
    download: boolean,
  ): Promise<FileUrl> {
    if (file.status !== 'ready') throw notFound('File');
    const expiresAt = new Date(Date.now() + LINK_SECONDS * 1000).toISOString();
    const name = download ? file.name : undefined;
    return {
      url: await this.storage.viewUrl(file.storage_path, name),
      expiresAt,
    };
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }
}

export function filePath(workspaceId: string, fileId: string) {
  return `${workspaceId}/${fileId}`;
}

/** The row permissions decide who finds it. */
export async function findFile(tx: Tx, id: string) {
  const file = await tx
    .selectFrom('app.files')
    .where('id', '=', id)
    .selectAll()
    .executeTakeFirst();
  if (!file) throw notFound('File');
  return file;
}

export function toFile(
  file: Pick<
    Awaited<ReturnType<typeof findFile>>,
    'id' | 'name' | 'mime_type' | 'size_bytes' | 'width' | 'height'
  >,
): File {
  return {
    id: file.id,
    name: file.name,
    mimeType: file.mime_type,
    sizeBytes: file.size_bytes,
    width: file.width,
    height: file.height,
  };
}

/** A file to show in the workspace: complete, and from there. */
export async function requireReadyFile(
  tx: Tx,
  id: string,
  { workspaceId, projectId }: { workspaceId: string; projectId?: string },
) {
  const file = await findFile(tx, id);
  const elsewhere =
    file.workspace_id !== workspaceId ||
    (file.project_id && projectId && file.project_id !== projectId);
  if (elsewhere) throw notFound('File');
  if (file.status !== 'ready') {
    throw new AppError(
      HttpStatus.CONFLICT,
      'file.not_ready',
      'The file has not finished uploading',
    );
  }
  return file;
}

export async function usedBytes(tx: Tx, workspaceId: string) {
  const { used } = await tx
    .selectFrom('app.files')
    .where('workspace_id', '=', workspaceId)
    .where('status', '<>', 'failed')
    .select(sql<number>`coalesce(sum(size_bytes), 0)::bigint`.as('used'))
    .executeTakeFirstOrThrow();
  return used;
}

export async function requireRoom(tx: Tx, workspaceId: string, bytes: number) {
  // One at a time per workspace: two uploads cannot take the same room.
  await sql`select pg_advisory_xact_lock(hashtextextended(${`files:${workspaceId}`}, 0))`.execute(
    tx,
  );
  const used = await usedBytes(tx, workspaceId);
  const limitBytes = await limitOf(tx, workspaceId);
  if (used + bytes > limitBytes) {
    throw tooLarge('workspace.storage_full', 'The workspace has no room left', {
      usedBytes: used,
      limitBytes,
    });
  }
}

export async function limitOf(tx: Tx, workspaceId: string) {
  const { demo_expires_at } = await tx
    .selectFrom('app.workspaces')
    .where('id', '=', workspaceId)
    .select('demo_expires_at')
    .executeTakeFirstOrThrow();
  return demo_expires_at ? DEMO_BYTES : WORKSPACE_BYTES;
}

function tooLarge(code: string, message: string, details: object) {
  return new AppError(HttpStatus.PAYLOAD_TOO_LARGE, code, message, {
    ...details,
  });
}
