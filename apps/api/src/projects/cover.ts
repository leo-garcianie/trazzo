import { HttpStatus } from '@nestjs/common';
import type { Cover, Illustration } from '@trazzo/contracts';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { requireReadyFile } from '../files/files.service.js';

export async function coverColumns(tx: Tx, workspaceId: string, cover: Cover) {
  if ('key' in cover) {
    const { key, background } = cover;
    return {
      cover_key: key,
      background_key: background,
      cover_file_id: null,
    };
  }
  const file = await requireReadyFile(tx, cover.fileId, { workspaceId });
  if (!file.mime_type.startsWith('image/')) {
    throw new AppError(
      HttpStatus.BAD_REQUEST,
      'request.invalid',
      'The cover must be an image',
    );
  }
  return { cover_key: null, background_key: null, cover_file_id: file.id };
}

export function toCover(row: {
  cover_key: Illustration['key'] | null;
  background_key: Illustration['background'] | null;
  cover_file_id: string | null;
}): Cover {
  return row.cover_file_id
    ? { fileId: row.cover_file_id }
    : { key: row.cover_key!, background: row.background_key! };
}
