import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { locale as readLocale } from 'next/root-params';
import { routing } from './routing';

export default getRequestConfig(async () => {
  const asked = await readLocale();
  const locale = hasLocale(routing.locales, asked)
    ? asked
    : routing.defaultLocale;
  const { default: messages } = (await import(
    `../../messages/${locale}.json`
  )) as { default: typeof import('../../messages/es.json') };
  // A date without a time is the same day everywhere.
  return { locale, messages, timeZone: 'UTC' };
});
