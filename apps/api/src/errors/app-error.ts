import { HttpException, type HttpStatus } from '@nestjs/common';

/** An expected failure, with the code the web translates for the person. */
export class AppError extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: string,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message, status);
  }
}
