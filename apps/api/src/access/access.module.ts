import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { createRemoteJWKSet } from 'jose';
import type { Env } from '../config/env.js';
import { AccessGuard } from './access.guard.js';
import { SessionReader, SIGNING_KEYS } from './session.js';
import { ShareTokens } from './share.js';

@Global()
@Module({
  providers: [
    SessionReader,
    ShareTokens,
    { provide: APP_GUARD, useClass: AccessGuard },
    {
      provide: SIGNING_KEYS,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const url = config.get('SUPABASE_URL', { infer: true });
        return createRemoteJWKSet(
          new URL(`${url}/auth/v1/.well-known/jwks.json`),
        );
      },
    },
  ],
  exports: [ShareTokens],
})
export class AccessModule {}
