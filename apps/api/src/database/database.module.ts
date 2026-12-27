import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kysely } from 'kysely';
import type { Env } from '../config/env.js';
import { connectionOptions, createPool } from './connection.js';
import { DatabaseService, KYSELY } from './database.service.js';
import { QuickPostgresDialect } from './quick-dialect.js';
import type { Database } from './schema.js';

@Global()
@Module({
  providers: [
    DatabaseService,
    {
      provide: KYSELY,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const pool = createPool(connectionOptions(config));
        return new Kysely<Database>({
          dialect: new QuickPostgresDialect({ pool }),
        });
      },
    },
  ],
  exports: [DatabaseService],
})
export class DatabaseModule {}
