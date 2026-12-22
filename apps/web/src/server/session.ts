import 'server-only';
import { createServerClient, type CookieMethodsServer } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import { env } from './env';

const COOKIE = 'trazzo-session';

/** A long session is split in several cookies: `.0`, `.1`… */
export const isSessionCookie = (name: string) =>
  new RegExp(`^${COOKIE}(\\.\\d+)?$`).test(name);

/** Supabase Auth, with the session in cookies the page code cannot read. */
export function createSessionClient(cookieMethods: CookieMethodsServer) {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, WEB_URL } = env();
  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: cookieMethods,
    cookieOptions: {
      name: COOKIE,
      httpOnly: true,
      sameSite: 'lax',
      secure: WEB_URL.startsWith('https:'),
    },
  });
}

/** For actions and route handlers, which can change the session. */
export async function sessionClient() {
  const store = await cookies();
  return createSessionClient({
    getAll: () => store.getAll(),
    setAll: (changes) =>
      changes.forEach(({ name, value, options }) =>
        store.set(name, value, options),
      ),
  });
}

/** For pages. proxy.ts already renewed it, so here it is only read. */
export async function readSession() {
  // The library looks at the time, which only exists in a real visit.
  await connection();
  const store = await cookies();
  const all = store.getAll();
  if (!all.some(({ name }) => isSessionCookie(name))) return null;
  const client = createSessionClient({ getAll: () => all, setAll: () => {} });
  const { data } = await client.auth.getSession();
  return data.session;
}

export const readToken = async () =>
  (await readSession())?.access_token ?? null;
