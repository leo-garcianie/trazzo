import { randomUUID } from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { Logger, type INestApplicationContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Kysely, PGliteDialect } from 'kysely';
import { fromPglite, PgBoss } from 'pg-boss';
import { Payments } from './../src/billing/payments.js';
import { DatabaseService, KYSELY } from './../src/database/database.service.js';
import { FileStorage } from './../src/files/file-storage.js';
import { JOBS, scheduledJobs, type Job } from './../src/jobs/jobs.js';
import { WorkerModule } from './../src/worker.module.js';
import { createDatabase } from './database.js';

describe('Jobs (e2e)', () => {
  let db: PGlite;
  let worker: INestApplicationContext;
  let boss: PgBoss;
  const flaky = vi.fn<Job['run']>();

  beforeAll(async () => {
    db = await createDatabase();
    const person = randomUUID();
    await db.exec(`
      insert into app.profiles (id, full_name) values ('${person}', 'Inés');
      insert into app.idempotency_keys (profile_id, key, request, created_at) values
        ('${person}', 'old', '', now() - interval '25 hours'),
        ('${person}', 'recent', '', now() - interval '23 hours');`);
    // The same login the worker uses, so missing permissions fail here.
    await db.exec('set session authorization trazzo_api');
    boss = new PgBoss({
      db: fromPglite(db),
      backend: 'pglite',
      migrate: false,
      reindex: false,
    });
    const module = await Test.createTestingModule({ imports: [WorkerModule] })
      .overrideProvider(PgBoss)
      .useValue(boss)
      .overrideProvider(KYSELY)
      .useValue(new Kysely({ dialect: new PGliteDialect({ pglite: db }) }))
      .overrideProvider(JOBS)
      .useFactory({
        inject: [DatabaseService, FileStorage, Payments],
        factory: (
          database: DatabaseService,
          storage: FileStorage,
          payments: Payments,
        ) => [
          ...scheduledJobs(database, storage, payments),
          { name: 'flaky', cron: '0 0 1 1 *', run: flaky },
        ],
      })
      .compile();
    worker = await module.init();
  }, 60_000);

  afterAll(() => worker.close());
  afterEach(() => vi.restoreAllMocks());

  const finished = (name: string, id: string | null) =>
    vi.waitFor(
      async () => {
        const [job] = await boss.findJobs(name, { id: id! });
        expect(job.state).toBe('completed');
        return job;
      },
      { timeout: 15_000, interval: 200 },
    );

  it('schedules every job', async () => {
    const names = (await boss.getSchedules()).map(({ name }) => name);
    expect(names.sort()).toEqual([
      'ai.recover',
      'billing.sync',
      'credits.renew',
      'demo.clean',
      'files.clean',
      'flaky',
      'idempotency.clean',
      'projects.purge',
    ]);
  });

  it('tries again when a job fails', async () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    await boss.updateQueue('flaky', { retryDelay: 0, retryBackoff: false });
    flaky.mockRejectedValueOnce(new Error('Not today')).mockResolvedValue();
    const job = await finished('flaky', await boss.send('flaky'));
    expect(job.retryCount).toBe(1);
    expect(flaky).toHaveBeenCalledTimes(2);
  }, 20_000);

  it('forgets old answers and keeps recent ones, however often it runs', async () => {
    const name = 'idempotency.clean';
    await finished(name, await boss.send(name));
    await finished(name, await boss.send(name));
    const left = await worker
      .get(DatabaseService)
      .actAs({ role: 'app_service' }, (tx) =>
        tx.selectFrom('app.idempotency_keys').select('key').execute(),
      );
    expect(left).toEqual([{ key: 'recent' }]);
  }, 20_000);
});
