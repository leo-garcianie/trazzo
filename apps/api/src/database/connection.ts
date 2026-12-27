import { Logger } from '@nestjs/common';
import { Pool, types, type PoolConfig } from 'pg';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';

const DATE = 1082;
const BIGINT = 20;

/**
 * A day stays as text: turning it into a Date would move it to another time
 * zone. Large integers become numbers; ours are amounts and always fit.
 */
export const PARSERS: Record<number, (value: string) => unknown> = {
  [DATE]: (value) => value,
  [BIGINT]: Number,
};

export function connectionOptions(config: ConfigService<Env, true>) {
  const url = config.get('DATABASE_URL', { infer: true });
  const isLocal = new URL(url).hostname === 'localhost';
  return {
    connectionString: url,
    // Always checks the server's certificate, except on this computer.
    ssl: isLocal
      ? false
      : { ca: config.get('DATABASE_CA_CERT', { infer: true }) },
  } satisfies PoolConfig;
}

export function createPool(options: PoolConfig) {
  const pool = new Pool({
    ...options,
    max: 10,
    // Opening one takes several trips. With the 10 seconds of the library,
    // whoever stops to read a page would wait for it in the next one.
    idleTimeoutMillis: 5 * 60_000,
    keepAlive: true,
    // For QuickPostgresDialect: a query does not wait for the one before.
    pipeline: true,
    types: {
      getTypeParser: (oid, format) =>
        PARSERS[oid] ?? types.getTypeParser(oid, format),
    },
  });
  // The server closes idle connections now and then. The pool opens another
  // one, but without this listener Node would end the whole process.
  const logger = new Logger('Database');
  pool.on('error', ({ message }) => logger.warn(message));
  return pool;
}
