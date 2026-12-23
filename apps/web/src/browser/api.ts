import { errorSchema } from '@trazzo/contracts';

/**
 * Asks the API from the page. proxy.ts adds the session.
 * Answers null, or the code of what went wrong.
 */
export async function send(
  method: 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: object,
): Promise<string | null> {
  try {
    const response = await fetch(`/api/v1${path}`, {
      method,
      headers: body && { 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    if (response.ok) return null;
    return errorSchema.parse(await response.json()).code;
  } catch {
    return 'unknown';
  }
}
