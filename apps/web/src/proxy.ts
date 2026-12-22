import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing';
import { apiUrl } from './server/env';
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
  if (!token && (pathname === '/' || pathname.startsWith('/w/')))
    return save(NextResponse.redirect(new URL('/login', request.url)));
  return save(showInLanguage(request));
}

export const config = {
  // Everything but what Next serves by itself and files.
  matcher: ['/api/:path*', '/((?!_next|.*\\..*).*)'],
};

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

/** The session goes in its header, and its cookies stay here. */
function toApi(request: NextRequest, token: string | null) {
  const { pathname, search } = request.nextUrl;
  const headers = new Headers(request.headers);
  headers.delete('authorization');
  if (token) headers.set('authorization', `Bearer ${token}`);
  const cookies = request.cookies
    .getAll()
    .filter(({ name }) => !isSessionCookie(name))
    .map(({ name, value }) => `${name}=${encodeURIComponent(value)}`);
  headers.set('cookie', cookies.join('; '));
  return NextResponse.rewrite(new URL(pathname + search, apiUrl()), {
    request: { headers },
  });
}
