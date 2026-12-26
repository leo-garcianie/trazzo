import type { Project } from '@trazzo/contracts';
import { useLocale } from 'next-intl';
import { formatNumber } from '@/i18n/numbers';

type Money = NonNullable<Project['budget']>;

/** "$24,000", with cents only when there are some. */
export function useMoney() {
  const locale = useLocale();
  return ({ amountMinor, currency }: Money) =>
    formatNumber(locale, amountMinor / 100, {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      trailingZeroDisplay: 'stripIfInteger',
    });
}
