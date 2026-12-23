'use client';

import type { Locale } from '@trazzo/contracts';
import { useEffect, useEffectEvent, useRef } from 'react';
import { Icon } from '@/components/icon/icon';
import { LOCALE_COOKIE, LOCALE_SECONDS } from '@/i18n/routing';
import styles from './language-select.module.css';

/** Each one in its own language, so whoever needs it can find it. */
const LANGUAGES: Record<Locale, string> = { es: 'Español', en: 'English' };

export function LanguageSelect({
  label,
  current,
  save,
}: {
  label: string;
  current: Locale;
  /** Where else to remember it, besides this browser. */
  save?: (locale: Locale) => Promise<void>;
}) {
  const select = useRef<HTMLSelectElement>(null);
  const choose = async () => {
    const locale = select.current!.value as Locale;
    await save?.(locale);
    changeLanguage(locale);
  };
  // They may choose before the code of the page arrives.
  const chooseEarly = useEffectEvent(() => {
    if (select.current!.value !== current) void choose();
  });
  useEffect(() => chooseEarly(), []);
  return (
    <span className={styles.wrapper}>
      <Icon name="globe" />
      <select
        ref={select}
        // Firefox would put back the last one when it loads again.
        autoComplete="off"
        aria-label={label}
        defaultValue={current}
        className={styles.select}
        onChange={choose}
      >
        {Object.entries(LANGUAGES).map(([locale, name]) => (
          <option key={locale} value={locale} lang={locale}>
            {name}
          </option>
        ))}
      </select>
      <Icon name="chevronDown" size={13} />
    </span>
  );
}

/** The whole page changes, even its `lang`: it is loaded again. */
function changeLanguage(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${LOCALE_SECONDS}; samesite=lax`;
  window.location.reload();
}
