import type { DatabaseService } from '../database/database.service.js';
import { recoverAnswers } from '../ai/recover.js';
import { renewFreeCredits } from '../billing/renew-credits.js';
import { cleanFiles } from '../files/clean-files.js';
import type { FileStorage } from '../files/file-storage.js';
import { cleanIdempotencyKeys } from '../idempotency/clean-keys.js';
import { purgeDeleted } from '../projects/purge.js';

export const JOBS = Symbol('JOBS');

/**
 * A job may run more than once, after a failure or a restart. Running it
 * again must never charge, send or create anything twice.
 */
export type Job = {
  name: string;
  /** When it runs, in UTC. */
  cron: string;
  run: () => Promise<void>;
};

export function scheduledJobs(
  database: DatabaseService,
  storage: FileStorage,
): Job[] {
  return [
    {
      name: 'ai.recover',
      cron: '*/10 * * * *',
      run: () => recoverAnswers(database),
    },
    {
      name: 'credits.renew',
      cron: '5 0 * * *',
      run: () => renewFreeCredits(database),
    },
    {
      name: 'idempotency.clean',
      cron: '15 9 * * *',
      run: () => cleanIdempotencyKeys(database),
    },
    {
      name: 'projects.purge',
      cron: '30 9 * * *',
      run: () => purgeDeleted(database),
    },
    {
      name: 'files.clean',
      cron: '45 * * * *',
      run: () => cleanFiles(database, storage),
    },
  ];
}
