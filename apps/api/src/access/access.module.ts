import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { createRemoteJWKSet } from 'jose';
import type { Env } from '../config/env.js';
import { AccessGuard } from './access.guard.js';
import { LIMITS, LimitsGuard } from './limits.js';
import { SessionReader, SIGNING_KEYS } from './session.js';
import { ShareTokens } from './share.js';

@Global()
@Module({
  imports: [ThrottlerModule.forRoot(LIMITS)],
  providers: [
    SessionReader,
    ShareTokens,
    { provide: APP_GUARD, useClass: AccessGuard },
    // In this order: the limits count by the person who is calling.
    { provide: APP_GUARD, useClass: LimitsGuard },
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
