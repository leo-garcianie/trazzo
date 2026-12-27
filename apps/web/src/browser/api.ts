import { errorSchema } from '@trazzo/contracts';
import type { z } from 'zod';
import { markChanged } from './changes';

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
  /** For what is not usual. */
  headers?: Record<string, string>,
): Promise<
  | { data: z.infer<T>; error: null; details?: undefined }
  | { data: null; error: string; details?: Record<string, unknown> }
> {
  try {
    const response = await request(method, path, body, headers);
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
  /** For what is not usual. */
  headers?: Record<string, string>,
): Promise<string | null> {
  try {
    const response = await request(method, path, body, headers);
    if (response.ok) return null;
    return errorSchema.parse(await response.json()).code;
  } catch {
    return 'unknown';
  }
}

const request = async (
  method: Method,
  path: string,
  body?: object,
  headers?: Record<string, string>,
) => {
  const response = await fetch(`/api/v1${path}`, {
    method,
    headers: {
      ...(body && { 'content-type': 'application/json' }),
      ...headers,
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (method !== 'GET') markChanged();
  return response;
};
