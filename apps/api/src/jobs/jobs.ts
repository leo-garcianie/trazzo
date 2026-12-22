import type { DatabaseService } from '../database/database.service.js';
import { recoverAnswers } from '../ai/recover.js';
import type { Payments } from '../billing/payments.js';
import { syncPayments } from '../billing/sync-payments.js';
import { renewFreeCredits } from '../billing/renew-credits.js';
import { cleanDemos } from '../demo/clean-demos.js';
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
  payments: Payments,
): Job[] {
  return [
    {
      name: 'demo.clean',
      cron: '20 * * * *',
      run: () => cleanDemos(database),
    },
    {
      name: 'billing.sync',
      cron: '*/10 * * * *',
      run: () => syncPayments(database, payments),
    },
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
