import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

/** Finds the language of the person and shows the page in it. */
export default createMiddleware(routing);

export const config = {
  // Everything but the API, what Next serves by itself and files.
  matcher: '/((?!api|_next|.*\\..*).*)',
};
