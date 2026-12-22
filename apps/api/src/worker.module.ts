import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PgBoss } from 'pg-boss';
import { envSchema, type Env } from './config/env.js';
import { connectionOptions } from './database/connection.js';
import { DatabaseModule } from './database/database.module.js';
import { DatabaseService } from './database/database.service.js';
import { JOBS, scheduledJobs } from './jobs/jobs.js';
import { JobsRunner } from './jobs/jobs.runner.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    DatabaseModule,
  ],
  providers: [
    JobsRunner,
    { provide: JOBS, inject: [DatabaseService], useFactory: scheduledJobs },
    {
      provide: PgBoss,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        new PgBoss({
          ...connectionOptions(config),
          max: 3,
          // Its tables come from the migrations; this role cannot change them.
          migrate: false,
          reindex: false,
        }),
    },
  ],
})
export class WorkerModule {}
