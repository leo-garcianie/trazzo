import { randomUUID } from 'node:crypto';
import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import type { ErrorResponse } from '@trazzo/contracts';
import { AppError } from './app-error.js';

// Used when Nest itself rejects the request, before our code can say why.
const DEFAULT_CODES: Record<number, string> = {
  400: 'request.invalid',
  401: 'auth.required',
  403: 'permission.denied',
  404: 'resource.not_found',
  413: 'request.too_large',
  429: 'request.rate_limited',
};

const MISSING_KEY: number = HttpStatus.SERVICE_UNAVAILABLE;

@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(error: unknown, host: ArgumentsHost) {
    const { httpAdapter } = this.adapterHost;
    const response: unknown = host.switchToHttp().getResponse();
    const requestId = randomUUID();
    const status = error instanceof HttpException ? error.getStatus() : 500;

    // A missing key was already said when starting: see main.ts.
    const isKnown =
      error instanceof AppError && error.getStatus() === MISSING_KEY;
    if (status >= 500 && !isKnown) {
      this.logger.error(
        `Request ${requestId} failed`,
        error instanceof Error ? error.stack : String(error),
      );
    }

    httpAdapter.reply(response, toBody(error, status, requestId), status);
  }
}

function toBody(
  error: unknown,
  status: number,
  requestId: string,
): ErrorResponse {
  if (error instanceof AppError) {
    const { code, message, details } = error;
    return { code, message, requestId, details };
  }
  // Anything unexpected stays in the log: its message may reveal internals.
  if (!(error instanceof HttpException) || status >= 500) {
    return {
      code: 'internal.error',
      message: 'Something went wrong',
      requestId,
      details: {},
    };
  }
  return {
    code: DEFAULT_CODES[status] ?? 'request.failed',
    message: error.message,
    requestId,
    details: {},
  };
}
