import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Session } from './session.js';

/**
 * Who may call a route. Every route needs one: without it, nobody can.
 *   public   anyone
 *   session  any person who signed in
 */
export const Access = Reflector.createDecorator<'public' | 'session'>();

export type RequestWithSession = Request & { session?: Session };

/** The person calling. Only for routes with `@Access('session')`. */
export const CurrentSession = createParamDecorator(
  (_: unknown, context: ExecutionContext) => {
    const { session } = context.switchToHttp().getRequest<RequestWithSession>();
    if (!session) throw new Error('This route has no session');
    return session;
  },
);
