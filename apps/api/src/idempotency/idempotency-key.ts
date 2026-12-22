import {
  createParamDecorator,
  HttpStatus,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { AppError } from '../errors/app-error.js';

/** The `Idempotency-Key` header, if the web sent one. See `once`. */
export const IdempotencyKey = createParamDecorator(
  (_: unknown, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest<Request>();
    const key = request.get('Idempotency-Key');
    if (key === undefined || (key.length >= 1 && key.length <= 100)) return key;
    throw new AppError(
      HttpStatus.BAD_REQUEST,
      'request.invalid',
      'Idempotency-Key must have between 1 and 100 characters',
    );
  },
);
