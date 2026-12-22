import type { Locale, Project } from '@trazzo/contracts';
import { useLocale } from 'next-intl';

type Money = NonNullable<Project['budget']>;

/** Each language with the country whose format it uses. */
const REGIONS: Record<Locale, string> = { es: 'es-MX', en: 'en-US' };

/** "$24,000", with cents only when there are some. */
export function useMoney() {
  const region = REGIONS[useLocale()];
  return ({ amountMinor, currency }: Money) =>
    new Intl.NumberFormat(region, {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      trailingZeroDisplay: 'stripIfInteger',
    }).format(amountMinor / 100);
}
