import { localeSchema } from '@trazzo/contracts';
import { defineRouting } from 'next-intl/routing';

export const LOCALE_COOKIE = 'NEXT_LOCALE';
export const LOCALE_SECONDS = 60 * 60 * 24 * 365;

/**
 * The address is the same in every language. Inside, each page lives under
 * its locale, so it can be prepared in advance: see proxy.ts.
 */
export const routing = defineRouting({
  locales: localeSchema.options,
  defaultLocale: 'es',
  localePrefix: 'never',
  localeCookie: { name: LOCALE_COOKIE, maxAge: LOCALE_SECONDS },
});
