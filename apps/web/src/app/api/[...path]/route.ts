import type { NextRequest } from 'next/server';
import { apiUrl } from '@/server/env';

// They describe one connection, and each side has its own. The body arrives
// here already decompressed.
const OF_THE_CONNECTION = [
  'connection',
  'content-encoding',
  'content-length',
  'host',
  'keep-alive',
  'transfer-encoding',
];

/**
 * Passes to the API what the browser asks. The proxy has already put the
 * session in its header. It is not a rewrite, because not every host can send
 * one to another server.
 */
async function pass(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  try {
    const response = await fetch(apiUrl() + pathname + search, {
      method: request.method,
      headers: without(request.headers),
      body: request.body,
      // What arrives is sent on without waiting for the end.
      ...(request.body && { duplex: 'half' }),
      cache: 'no-store',
      redirect: 'manual',
      signal: request.signal,
    });
    return new Response(response.body, {
      status: response.status,
      headers: without(response.headers),
    });
  } catch (error) {
    if (!request.signal.aborted) console.error(error);
    return new Response(null, { status: 502 });
  }
}

function without(all: Headers) {
  const headers = new Headers(all);
  OF_THE_CONNECTION.forEach((name) => headers.delete(name));
  return headers;
}

export {
  pass as DELETE,
  pass as GET,
  pass as PATCH,
  pass as POST,
  pass as PUT,
};
