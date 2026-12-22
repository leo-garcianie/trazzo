import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { IMAGE_CREDITS } from '@trazzo/contracts';
import { sql } from 'kysely';
import { DatabaseService } from '../database/database.service.js';
import type { Tx } from '../database/schema.js';
import { FileStorage } from '../files/file-storage.js';
import { filePath } from '../files/files.service.js';
import { ImageModel, ImageRefused } from './image-model.js';
import {
  IMAGE_SIZES,
  imageInputSchema,
  imagePrompt,
  type ImageInput,
} from './image-prompt.js';
import { closeRequest } from './ledger.js';
import { IMAGE_USD } from './prices.js';

const LOOK_EVERY_MS = 2000;

type Claimed = NonNullable<Awaited<ReturnType<typeof claim>>>;

/** Generates the images people asked for. Lives in the worker process. */
@Injectable()
export class ImageRunner
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(ImageRunner.name);
  private readonly stopped = new AbortController();
  private loop?: Promise<void>;

  constructor(
    private readonly database: DatabaseService,
    private readonly storage: FileStorage,
    private readonly model: ImageModel,
  ) {}

  onApplicationBootstrap() {
    if (this.model.ready) this.loop = this.keepLooking();
  }

  /** What it was doing is taken again later if there is no time to finish. */
  async onApplicationShutdown() {
    this.stopped.abort();
    await this.loop;
  }

  private async keepLooking() {
    const { signal } = this.stopped;
    while (!signal.aborted) {
      const worked = await this.runNext().catch((error: unknown) => {
        this.logger.error('Could not generate images', error);
        return false;
      });
      if (!worked) {
        await sleep(LOOK_EVERY_MS, null, { signal }).catch(() => null);
      }
    }
  }

  /** Takes the oldest request. False if there is none. */
  async runNext(): Promise<boolean> {
    const request = await this.asService(claim);
    if (!request) return false;
    const { data: input } = imageInputSchema.safeParse(request.input);
    // Someone who deletes their account takes what they had asked for.
    if (!input) {
      await this.finish(request, 0, { usd: 0, error: 'ai.failed' });
      return true;
    }

    const missing = Array.from({ length: input.count }, (_, i) => i + 1).filter(
      (number) => !request.ready.includes(imageName(number)),
    );
    // After an hour it no longer tries: it settles with what there is.
    const results = request.expired
      ? missing.map(() => ({ error: 'ai.failed', usd: 0 }))
      : await Promise.all(
          missing.map((number) => this.generate(request, input, number)),
        );
    const errors = results.flatMap(({ error }) => error ?? []);
    const usd = results.reduce((sum, result) => sum + result.usd, 0);
    await this.finish(request, input.count - errors.length, {
      usd: usd + request.ready.length * IMAGE_USD,
      error: errors.includes('ai.failed') ? 'ai.failed' : errors[0],
    });
    return true;
  }

  private async generate(
    request: Claimed,
    input: ImageInput,
    number: number,
  ): Promise<{ usd: number; error?: string }> {
    let usd = 0;
    try {
      const size = IMAGE_SIZES[input.format];
      const image = await this.model.generate(imagePrompt(input), size);
      usd = image.costUsd;
      const id = randomUUID();
      const path = filePath(request.workspace_id, id);
      // First the row: if this stops halfway, the cleaning job finds it.
      await this.asService((tx) =>
        tx
          .insertInto('app.files')
          .values({
            id,
            workspace_id: request.workspace_id,
            project_id: request.project_id,
            storage_path: path,
            name: imageName(number),
            mime_type: image.mimeType,
            size_bytes: image.data.length,
            ...size,
            ai_request_id: request.id,
            uploaded_by: request.profile_id,
          })
          .execute(),
      );
      await this.storage.put(path, image.data, image.mimeType);
      await this.asService((tx) =>
        tx
          .updateTable('app.files')
          .set({ status: 'ready' })
          .where('id', '=', id)
          .execute(),
      );
      return { usd };
    } catch (error) {
      if (error instanceof ImageRefused) return { usd, error: 'ai.refused' };
      this.logger.error(`Image ${number} of ${request.id} failed`, error);
      return { usd, error: 'ai.failed' };
    }
  }

  private finish(
    request: Claimed,
    made: number,
    { usd, error }: { usd: number; error?: string },
  ) {
    return this.asService((tx) =>
      closeRequest(tx, request.id, {
        status: made === 0 ? 'failed' : error ? 'partial' : 'done',
        credits: made * IMAGE_CREDITS,
        usd,
        error,
      }),
    );
  }

  private asService<T>(run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_service' }, run);
  }
}

/** The oldest one waiting, or one whose process has not answered in a while. */
async function claim(tx: Tx) {
  const request = await tx
    .updateTable('app.ai_requests')
    .set({ status: 'running', started_at: sql<Date>`now()` })
    .where('id', '=', (eb) =>
      eb
        .selectFrom('app.ai_requests')
        .where('kind', '=', 'image')
        .where('finished_at', 'is', null)
        .where(
          sql<boolean>`(started_at is null or started_at < now() - interval '15 minutes')`,
        )
        .orderBy('created_at')
        .limit(1)
        .forUpdate()
        .skipLocked()
        .select('id'),
    )
    .returning([
      'id',
      'workspace_id',
      'project_id',
      'profile_id',
      'input',
      sql<boolean>`created_at < now() - interval '1 hour'`.as('expired'),
    ])
    .executeTakeFirst();
  if (!request) return null;
  const files = await tx
    .selectFrom('app.files')
    .where('ai_request_id', '=', request.id)
    .where('status', '=', 'ready')
    .select('name')
    .execute();
  return { ...request, ready: files.map(({ name }) => name) };
}

function imageName(number: number) {
  return `trazzo-ia-${number}.webp`;
}
