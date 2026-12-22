import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool, types } from 'pg';
import type { Env } from '../config/env.js';
import { connectionOptions, PARSERS } from './connection.js';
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
        const pool = new Pool({
          ...connectionOptions(config),
          max: 10,
          types: {
            getTypeParser: (oid, format) =>
              PARSERS[oid] ?? types.getTypeParser(oid, format),
          },
        });
        return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
      },
    },
  ],
  exports: [DatabaseService],
})
export class DatabaseModule {}
