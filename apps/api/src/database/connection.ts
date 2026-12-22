import type { ConfigService } from '@nestjs/config';
import type { PoolConfig } from 'pg';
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
