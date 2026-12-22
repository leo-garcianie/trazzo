import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { PgBoss } from 'pg-boss';
import { JOBS, type Job } from './jobs.js';

// Waits 30 seconds, then a bit longer each time: about 15 minutes in all.
const RETRIES = { retryLimit: 5, retryDelay: 30, retryBackoff: true };

/** Takes jobs from the queue. It lives in its own process: see worker.ts. */
@Injectable()
export class JobsRunner
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(JobsRunner.name);

  constructor(
    private readonly boss: PgBoss,
    @Inject(JOBS) private readonly jobs: Job[],
  ) {}

  async onApplicationBootstrap() {
    this.boss.on('error', (error) => this.logger.error(error));
    this.boss.on('warning', ({ message }) => this.logger.warn(message));
    await this.boss.start();
    for (const { name, cron, run } of this.jobs) {
      await this.boss.createQueue(name, RETRIES);
      await this.boss.work(name, async () => {
        try {
          await run();
        } catch (error) {
          this.logger.error(`Job ${name} failed`, error);
          throw error;
        }
      });
      await this.boss.schedule(name, cron);
    }
    this.logger.log(`Ready, with ${this.jobs.length} scheduled jobs`);
  }

  /** Lets the jobs that are running finish. */
  onApplicationShutdown() {
    return this.boss.stop();
  }
}
