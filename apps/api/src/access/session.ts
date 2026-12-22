import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { errors, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';
import type { Env } from '../config/env.js';
import { AppError } from '../errors/app-error.js';

export const SIGNING_KEYS = Symbol('SIGNING_KEYS');

const claimsSchema = z.object({
  sub: z.uuid(),
  email: z.email().optional().catch(undefined),
  is_anonymous: z.boolean().catch(false),
  // The person can change these at will: fine for a name, never for access.
  user_metadata: z.record(z.string(), z.unknown()).catch({}),
});

export type Session = {
  profileId: string;
  email?: string;
  /** Someone trying the demo, without an account. */
  anonymous: boolean;
  metadata: Record<string, unknown>;
};

/** Reads the sessions Supabase issues, using its public keys. */
@Injectable()
export class SessionReader {
  private readonly issuer: string;

  constructor(
    @Inject(SIGNING_KEYS) private readonly keys: JWTVerifyGetKey,
    config: ConfigService<Env, true>,
  ) {
    this.issuer = `${config.get('SUPABASE_URL', { infer: true })}/auth/v1`;
  }

  async read(authorization: string | undefined): Promise<Session> {
    const token = /^Bearer (\S+)$/i.exec(authorization ?? '')?.[1];
    if (!token) throw sessionRequired();
    try {
      const { payload } = await jwtVerify(token, this.keys, {
        issuer: this.issuer,
        audience: 'authenticated',
        algorithms: ['ES256'],
        requiredClaims: ['exp'],
      });
      const claims = claimsSchema.parse(payload);
      return {
        profileId: claims.sub,
        email: claims.email,
        anonymous: claims.is_anonymous,
        metadata: claims.user_metadata,
      };
    } catch (error) {
      if (isUnreachable(error)) throw error;
      throw sessionRequired();
    }
  }
}

export function sessionRequired() {
  return new AppError(
    HttpStatus.UNAUTHORIZED,
    'auth.required',
    'A valid session is required',
  );
}

/** Failing to load the keys is our problem, not a bad session. */
function isUnreachable(error: unknown) {
  if (error instanceof errors.JWKSTimeout) return true;
  if (error instanceof errors.JOSEError)
    return error.code === 'ERR_JOSE_GENERIC';
  return !(error instanceof z.ZodError);
}
