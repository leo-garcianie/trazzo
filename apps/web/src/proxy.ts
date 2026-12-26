import { sharedProjectSchema } from '@trazzo/contracts';
import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { LOCALE_COOKIE, LOCALE_SECONDS, routing } from './i18n/routing';
import { apiUrl, env } from './server/env';
import { createSessionClient, isSessionCookie } from './server/session';

const showInLanguage = createMiddleware(routing);

/**
 * Before any page: renews the session, finds the language and passes to the
 * API what is for it. It protects nothing: the API checks every permission.
 */
export default async function proxy(request: NextRequest) {
  const { token, save } = await renewSession(request);
  const { pathname } = request.nextUrl;
  if (pathname.startsWith('/api/')) return save(toApi(request, token));
  const inside = pathname === '/' || pathname.startsWith('/w/');
  const entry = env().DEMO_ONLY ? '/demo' : '/login';
  if ((inside && !token) || (entry === '/demo' && isForAccounts(pathname)))
    return save(NextResponse.redirect(new URL(entry, request.url)));
  const locale = await languageOfLink(request);
  if (locale) request.cookies.set(LOCALE_COOKIE, locale);
  const response = showInLanguage(request);
  if (locale)
    response.cookies.set(LOCALE_COOKIE, locale, {
      maxAge: LOCALE_SECONDS,
      sameSite: 'lax',
    });
  return save(response);
}

export const config = {
  // Everything but what Next serves by itself and files.
  matcher: ['/api/:path*', '/((?!_next|.*\\..*).*)'],
};

/** What makes no sense when there are no accounts. */
const isForAccounts = (pathname: string) =>
  /^\/(login|invitations|auth)(\/|$)/.test(pathname);

/** A session lasts an hour, and only here can every page renew it. */
async function renewSession(request: NextRequest) {
  const changes: ((response: NextResponse) => void)[] = [];
  const save = (response: NextResponse) => {
    changes.forEach((change) => change(response));
    return response;
  };
  if (!request.cookies.getAll().some(({ name }) => isSessionCookie(name)))
    return { token: null, save };

  const client = createSessionClient({
    getAll: () => request.cookies.getAll(),
    setAll: (cookies, headers) => {
      // The page reads the request, and the browser gets the response.
      cookies.forEach(({ name, value }) => request.cookies.set(name, value));
      changes.push((response) => {
        cookies.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([name, value]) =>
          response.headers.set(name, value),
        );
      });
    },
  });
  const { data } = await client.auth.getSession();
  return { token: data.session?.access_token ?? null, save };
}

/**
 * The one the team chose for a client, the first time they come. After that,
 * the one of their browser, which they can change.
 */
async function languageOfLink(request: NextRequest) {
  const token = /^\/r\/([\w-]+)/.exec(request.nextUrl.pathname)?.[1];
  if (!token || request.cookies.has(LOCALE_COOKIE)) return null;
  const address = request.headers.get('x-forwarded-for');
  try {
    const response = await fetch(`${apiUrl()}/api/v1/shared/project`, {
      headers: {
        authorization: `Share ${token}`,
        ...(address && { 'x-forwarded-for': address }),
      },
      signal: AbortSignal.timeout(5000),
    });
    return sharedProjectSchema.parse(await response.json()).locale;
  } catch {
    // The page is the one to say that the link does not work.
    return null;
  }
}

const isShared = (pathname: string) => pathname.startsWith('/api/v1/shared/');

/** The session goes in its header, and its cookies stay here. */
function toApi(request: NextRequest, token: string | null) {
  const { pathname, search } = request.nextUrl;
  const headers = new Headers(request.headers);
  // With the link of a client, it stays as the page sent it.
  if (!isShared(pathname)) {
    headers.delete('authorization');
    if (token) headers.set('authorization', `Bearer ${token}`);
  }
  const cookies = request.cookies
    .getAll()
    .filter(({ name }) => !isSessionCookie(name))
    .map(({ name, value }) => `${name}=${encodeURIComponent(value)}`);
  headers.set('cookie', cookies.join('; '));
  return NextResponse.rewrite(new URL(pathname + search, apiUrl()), {
    request: { headers },
  });
}
