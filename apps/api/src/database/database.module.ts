import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import type { Env } from '../config/env.js';
import { DatabaseService, KYSELY } from './database.service.js';
import type { Database } from './schema.js';

@Global()
@Module({
  providers: [
    DatabaseService,
    {
      provide: KYSELY,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const url = config.get('DATABASE_URL', { infer: true });
        const isLocal = new URL(url).hostname === 'localhost';
        const pool = new Pool({
          connectionString: url,
          max: 10,
          // Always checks the server's certificate, except on this computer.
          ssl: isLocal
            ? false
            : { ca: config.get('DATABASE_CA_CERT', { infer: true }) },
        });
        return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
      },
    },
  ],
  exports: [DatabaseService],
})
export class DatabaseModule {}
