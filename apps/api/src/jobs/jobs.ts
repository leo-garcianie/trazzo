import type { DatabaseService } from '../database/database.service.js';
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

export function scheduledJobs(database: DatabaseService): Job[] {
  return [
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
  ];
}
