import { HttpStatus } from '@nestjs/common';
import type { Page } from '@trazzo/contracts';
import { AppError } from '../errors/app-error.js';

/**
 * The place where a page ended: the values its order uses, as text, so dates
 * keep every digit. Each list adds one more row to know if there is another
 * page.
 */
export function readCursor(cursor: string | undefined, parts: RegExp[]) {
  if (cursor === undefined) return null;
  const values = Buffer.from(cursor, 'base64url').toString().split('|');
  if (
    values.length !== parts.length ||
    !parts.every((part, index) => part.test(values[index]))
  ) {
    throw new AppError(
      HttpStatus.BAD_REQUEST,
      'request.invalid',
      'The cursor is not valid',
    );
  }
  return values;
}

export const DATE = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(\.\d+)?[+-]\d\d(:\d\d)?$/;
export const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/;
export const NUMBER = /^\d{1,15}$/;

export function toPage<Row, T>(
  rows: Row[],
  limit: number,
  placeOf: (row: Row) => (string | number)[],
  toItem: (row: Row) => T,
): Page<T> {
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  const nextCursor =
    rows.length > limit && last
      ? Buffer.from(placeOf(last).join('|')).toString('base64url')
      : null;
  return { items: page.map(toItem), nextCursor };
}
