import type { ConfigService } from '@nestjs/config';
import type { PoolConfig } from 'pg';
import type { Env } from '../config/env.js';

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
