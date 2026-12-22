import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Session } from './session.js';
import type { Share } from './share.js';

/**
 * Who may call a route. Every route needs one: without it, nobody can.
 *   public   anyone
 *   session  any person who signed in
 *   share    a client who opened a link
 */
export const Access = Reflector.createDecorator<
  'public' | 'session' | 'share'
>();

export type RequestWithSession = Request & {
  session?: Session;
  share?: Share;
};

/** The person calling. Only for routes with `@Access('session')`. */
export const CurrentSession = createParamDecorator(
  (_: unknown, context: ExecutionContext) => {
    const { session } = context.switchToHttp().getRequest<RequestWithSession>();
    if (!session) throw new Error('This route has no session');
    return session;
  },
);

/** The client calling. Only for routes with `@Access('share')`. */
export const CurrentShare = createParamDecorator(
  (_: unknown, context: ExecutionContext) => {
    const { share } = context.switchToHttp().getRequest<RequestWithSession>();
    if (!share) throw new Error('This route has no client link');
    return share;
  },
);
