import { HttpStatus, Injectable } from '@nestjs/common';
import type { FileUrl, Me } from '@trazzo/contracts';
import type { Session } from '../access/session.js';
import { DatabaseService } from '../database/database.service.js';
import { AppError } from '../errors/app-error.js';
import { FileStorage, LINK_SECONDS } from '../files/file-storage.js';
import { looksLike } from '../files/file-type.js';
import { AccountService } from './account.service.js';
import { newPhotoPath } from './photo.js';
import { notFound } from './roles.js';

@Injectable()
export class PhotosService {
  constructor(
    private readonly database: DatabaseService,
    private readonly storage: FileStorage,
    private readonly account: AccountService,
  ) {}

  /** The web sends it small, so it fits in the request. */
  async save(session: Session, image: string): Promise<Me> {
    const data = Buffer.from(image, 'base64');
    if (!looksLike('image/jpeg', data)) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        'file.rejected',
        'The photo must be a JPEG',
      );
    }
    await this.account.get(session);
    const path = newPhotoPath(session.profileId);
    await this.storage.put(path, data, 'image/jpeg');
    try {
      await this.keep(session, path);
    } catch (error) {
      await this.storage.remove([path]);
      throw error;
    }
    return this.account.get(session);
  }

  async remove(session: Session): Promise<Me> {
    await this.keep(session, null);
    return this.account.get(session);
  }

  /** The row permissions decide who sees it: the ones who share a workspace. */
  async url({ profileId }: Session, id: string): Promise<FileUrl> {
    const person = await this.database.actAs(
      { role: 'app_member', profileId },
      (tx) =>
        tx
          .selectFrom('app.profiles')
          .where('id', '=', id)
          .select('avatar_path')
          .executeTakeFirst(),
    );
    if (!person?.avatar_path) throw notFound('Photo');
    return {
      expiresAt: new Date(Date.now() + LINK_SECONDS * 1000).toISOString(),
      url: await this.storage.viewUrl(person.avatar_path),
    };
  }

  private keep({ profileId }: Session, path: string | null) {
    return this.database.actAs({ role: 'app_member', profileId }, (tx) =>
      tx
        .updateTable('app.profiles')
        .set({ avatar_path: path })
        .where('id', '=', profileId)
        .execute(),
    );
  }
}
