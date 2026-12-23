import { errorSchema } from '@trazzo/contracts';
import type { z } from 'zod';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * Asks the API from the page. proxy.ts adds the session.
 * Answers what it says, or the code of what went wrong.
 */
export async function ask<T extends z.ZodType>(
  method: Method,
  path: string,
  answer: T,
  body?: object,
): Promise<
  | { data: z.infer<T>; error: null; details?: undefined }
  | { data: null; error: string; details?: Record<string, unknown> }
> {
  try {
    const response = await request(method, path, body);
    const data: unknown =
      response.status === 204 ? null : await response.json();
    if (response.ok) return { data: answer.parse(data), error: null };
    const { code, details } = errorSchema.parse(data);
    return { data: null, error: code, details };
  } catch {
    return { data: null, error: 'unknown' };
  }
}

/** When only how it went matters: null, or the code of what went wrong. */
export async function send(
  method: Method,
  path: string,
  body?: object,
  /** The link of a client, instead of a session. */
  share?: string,
): Promise<string | null> {
  try {
    const response = await request(method, path, body, share);
    if (response.ok) return null;
    return errorSchema.parse(await response.json()).code;
  } catch {
    return 'unknown';
  }
}

const request = (method: Method, path: string, body?: object, share?: string) =>
  fetch(`/api/v1${path}`, {
    method,
    headers: {
      ...(body && { 'content-type': 'application/json' }),
      ...(share && { authorization: `Share ${share}` }),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
