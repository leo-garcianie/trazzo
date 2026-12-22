import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  IMAGE_CREDITS,
  type CreateImages,
  type ImageRequest,
} from '@trazzo/contracts';
import type { Session } from '../access/session.js';
import { findKit } from '../brand-kits/brand-kits.service.js';
import type { Env } from '../config/env.js';
import { DatabaseService } from '../database/database.service.js';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { FileStorage } from '../files/file-storage.js';
import { requireRoom, toFile } from '../files/files.service.js';
import { once } from '../idempotency/once.js';
import { editableProject } from '../projects/project-access.js';
import { notFound } from '../workspaces/roles.js';
import { ImageModel } from './image-model.js';
import type { ImageInput } from './image-prompt.js';
import { openRequest } from './ledger.js';
import { IMAGE_MAX_USD } from './prices.js';
import { aiUnavailable } from './text-model.js';

/** More than they take, so there is room when they arrive. */
const IMAGE_ROOM_BYTES = 3 * 1024 * 1024;

@Injectable()
export class ImagesService {
  private readonly dailyBudget: number;

  constructor(
    private readonly database: DatabaseService,
    private readonly model: ImageModel,
    private readonly storage: FileStorage,
    @Inject(ConfigService) config: ConfigService<Env, true>,
  ) {
    this.dailyBudget = config.get('AI_DAILY_BUDGET_USD', { infer: true });
  }

  /** Charges and leaves the work to the other process. */
  async create(
    session: Session,
    projectId: string,
    { prompt, format, count, brandKitId }: CreateImages,
    key?: string,
  ): Promise<ImageRequest> {
    if (!this.model.ready) throw aiUnavailable();
    if (!this.storage.ready) {
      throw new AppError(
        HttpStatus.SERVICE_UNAVAILABLE,
        'files.unavailable',
        'There is nowhere to keep the images',
      );
    }
    const { profileId } = session;
    const { workspaceId, input } = await this.as(session, async (tx) => {
      const { workspaceId } = await editableProject(tx, projectId, profileId);
      const project = await tx
        .selectFrom('app.projects')
        .where('id', '=', projectId)
        .select(['brand_kit_id', 'content_locale as locale'])
        .executeTakeFirstOrThrow();
      const kitId =
        brandKitId === undefined ? project.brand_kit_id : brandKitId;
      const kit = kitId ? await findKit(tx, kitId) : null;
      if (kit && kit.workspace_id !== workspaceId) throw notFound('Brand kit');
      // A copy: the kit may change before its turn comes.
      const input: ImageInput = {
        prompt,
        format,
        count,
        locale: project.locale,
        colors: kit?.colors ?? [],
        voice: kit?.voice ?? '',
      };
      return { workspaceId, input };
    });

    const { id } = await this.database.actAs({ role: 'app_service' }, (tx) => {
      const request = { profileId, key, action: 'image.create', projectId };
      const asked = { prompt, format, count, brandKitId };
      return once(tx, { ...request, ...asked }, async () => {
        await requireRoom(tx, workspaceId, count * IMAGE_ROOM_BYTES);
        const id = await openRequest(
          tx,
          {
            workspaceId,
            projectId,
            profileId,
            kind: 'image',
            input,
            credits: count * IMAGE_CREDITS,
            usd: count * IMAGE_MAX_USD,
          },
          this.dailyBudget,
        );
        return { id };
      });
    });
    return this.get(session, id);
  }

  /** Each request belongs to who made it: the database hides the rest. */
  get(session: Session, id: string): Promise<ImageRequest> {
    return this.as(session, async (tx) => {
      const request = await tx
        .selectFrom('app.ai_requests')
        .where('id', '=', id)
        .where('kind', '=', 'image')
        .select(['id', 'status', 'error', 'created_at'])
        .executeTakeFirst();
      if (!request) throw notFound('Request');
      const files = await tx
        .selectFrom('app.files')
        .where('ai_request_id', '=', id)
        .where('status', '=', 'ready')
        .orderBy('name')
        .select(['id', 'name', 'mime_type', 'size_bytes', 'width', 'height'])
        .execute();
      return {
        id: request.id,
        status: request.status,
        files: files.map(toFile),
        error: request.error,
        createdAt: request.created_at.toISOString(),
      };
    });
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }
}
