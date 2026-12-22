import { Injectable } from '@nestjs/common';
import {
  Throttle,
  ThrottlerGuard,
  type ThrottlerModuleOptions,
} from '@nestjs/throttler';
import type { Request } from 'express';
import type { RequestWithSession } from './access.js';

const MINUTE = 60_000;

/** For every route. Nobody who uses the app by hand gets here. */
export const LIMITS: ThrottlerModuleOptions = [{ limit: 300, ttl: MINUTE }];

/** Counts by person, or by address when there is no session. */
@Injectable()
export class LimitsGuard extends ThrottlerGuard {
  protected getTracker(request: RequestWithSession) {
    return Promise.resolve(request.session?.profileId ?? addressOf(request));
  }
}

type Limit = { limit: number; minutes: number };

/** For what costs money or invites abuse. Each route counts on its own. */
export const LimitTo = ({ limit, minutes }: Limit) =>
  Throttle({ default: { limit, ttl: minutes * MINUTE } });

/** The same, when a session says nothing about who it is. */
export const LimitByAddress = ({ limit, minutes }: Limit) =>
  Throttle({
    default: {
      limit,
      ttl: minutes * MINUTE,
      getTracker: (request) => addressOf(request as Request),
    },
  });

function addressOf(request: Request) {
  return request.ip ?? 'unknown';
}
