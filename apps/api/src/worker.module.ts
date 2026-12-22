import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PgBoss } from 'pg-boss';
import { ImageModelModule } from './ai/image-model.module.js';
import { ImageRunner } from './ai/image-runner.js';
import { PaymentsModule } from './billing/payments.module.js';
import { Payments } from './billing/payments.js';
import { envSchema, type Env } from './config/env.js';
import { connectionOptions } from './database/connection.js';
import { DatabaseModule } from './database/database.module.js';
import { DatabaseService } from './database/database.service.js';
import { FileStorage } from './files/file-storage.js';
import { StorageModule } from './files/files.module.js';
import { JOBS, scheduledJobs } from './jobs/jobs.js';
import { JobsRunner } from './jobs/jobs.runner.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    DatabaseModule,
    StorageModule,
    ImageModelModule,
    PaymentsModule,
  ],
  providers: [
    JobsRunner,
    ImageRunner,
    {
      provide: JOBS,
      inject: [DatabaseService, FileStorage, Payments],
      useFactory: scheduledJobs,
    },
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
