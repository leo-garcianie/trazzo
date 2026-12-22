import 'server-only';
import { errorSchema, meSchema } from '@trazzo/contracts';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { z } from 'zod';
import { apiUrl } from './env';
import { readToken } from './session';

/** `code` is the one of the API: the web has a text for each. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`The API answered ${status} ${code}`);
  }
}

type Options = {
  method?: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: object;
  /** For a session that has just started, when the cookies are not back yet. */
  token?: string;
};

/** Asks the API as the person who is using the web. */
export async function api<T extends z.ZodType>(
  path: string,
  answer: T,
  { method, body, token }: Options = {},
): Promise<z.infer<T>> {
  const session = token ?? (await readToken());
  if (!session) redirect('/login');
  // The API counts by address: without this, everyone would share ours.
  const address = (await headers()).get('x-forwarded-for');
  const response = await fetch(`${apiUrl()}/api/v1${path}`, {
    method,
    headers: {
      authorization: `Bearer ${session}`,
      ...(address && { 'x-forwarded-for': address }),
      ...(body && { 'content-type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  // Not for a session that has just started: that one should have worked.
  if (response.status === 401 && !token) redirect('/login');
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const { data: error } = errorSchema.safeParse(data);
    throw new ApiError(response.status, error?.code ?? 'unknown');
  }
  return answer.parse(data);
}

/** The person and their workspaces, asked once for each page. */
export const getMe = cache(() => api('/me', meSchema));
