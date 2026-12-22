import { createHash } from 'node:crypto';
import { HttpStatus } from '@nestjs/common';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';

type Request = { profileId: string; key?: string; action: string };

/**
 * Runs something once per key. Repeating the request returns the first
 * answer, which is stored in the same transaction as what it created: two at
 * once wait for each other. Never use it for answers that carry a secret.
 */
export async function once<T extends object>(
  tx: Tx,
  { profileId, key, ...content }: Request & Record<string, unknown>,
  run: () => Promise<T>,
): Promise<T> {
  if (!key) return run();
  const request = createHash('sha256')
    .update(JSON.stringify(content))
    .digest('hex');
  const isNew = await tx
    .insertInto('app.idempotency_keys')
    .values({ profile_id: profileId, key, request })
    .onConflict((conflict) =>
      conflict.columns(['profile_id', 'key']).doNothing(),
    )
    .returning('key')
    .executeTakeFirst();

  if (!isNew) {
    const saved = await tx
      .selectFrom('app.idempotency_keys')
      .where('profile_id', '=', profileId)
      .where('key', '=', key)
      .select(['request', 'response'])
      .executeTakeFirstOrThrow();
    if (saved.request !== request) {
      throw new AppError(
        HttpStatus.CONFLICT,
        'request.key_reused',
        'This key was used for a different request',
      );
    }
    return saved.response as T;
  }

  const response = await run();
  await tx
    .updateTable('app.idempotency_keys')
    .set({ response })
    .where('profile_id', '=', profileId)
    .where('key', '=', key)
    .execute();
  return response;
}
