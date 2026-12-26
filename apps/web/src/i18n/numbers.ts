import type { Locale } from '@trazzo/contracts';

/** Each language with the country whose numbers it uses. */
const REGIONS: Record<Locale, string> = { es: 'es-MX', en: 'en-US' };

/** "2,500" and "0.4", in both languages. */
export const formatNumber = (
  locale: Locale,
  number: number,
  options?: Intl.NumberFormatOptions,
) => new Intl.NumberFormat(REGIONS[locale], options).format(number);
