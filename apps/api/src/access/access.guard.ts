import {
  HttpStatus,
  Injectable,
  Logger,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppError } from '../errors/app-error.js';
import { Access, type RequestWithSession } from './access.js';
import { SessionReader } from './session.js';
import { ShareTokens } from './share.js';

@Injectable()
export class AccessGuard implements CanActivate {
  private readonly logger = new Logger(AccessGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionReader,
    private readonly shares: ShareTokens,
  ) {}

  async canActivate(context: ExecutionContext) {
    const access = this.reflector.getAllAndOverride(Access, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (access === 'public') return true;
    if (access === 'session') {
      const request = context.switchToHttp().getRequest<RequestWithSession>();
      request.session = await this.sessions.read(request.headers.authorization);
      return true;
    }
    if (access === 'share') {
      const request = context.switchToHttp().getRequest<RequestWithSession>();
      request.share = this.shares.read(request);
      return true;
    }
    this.logger.error(
      `${context.getClass().name}.${context.getHandler().name} does not declare who can use it`,
    );
    throw new AppError(
      HttpStatus.FORBIDDEN,
      'permission.denied',
      'Not allowed',
    );
  }
}
