'use client';

import type { Locale } from '@trazzo/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { useAnswer } from '@/browser/use-answer';
import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import type { EnterError, Going } from '@/server/actions';
import styles from './page.module.css';

export function LoginOptions({
  enter,
  invitation,
  hasSession = false,
}: {
  enter: (
    last: EnterError | Going | null,
    form: FormData,
  ) => Promise<EnterError | Going>;
  /** To accept it once they are in. The demo cannot. */
  invitation?: string;
  /** Already in, but maybe with the wrong account. */
  hasSession?: boolean;
}) {
  const t = useTranslations('login');
  const locale: Locale = useLocale();
  const [answer, action, sending] = useActionState(enter, null);
  const { error, going } = useAnswer(answer);
  const pending = sending || going;
  return (
    <form action={action} className={styles.options}>
      {error && !pending && (
        <p role="alert" className={styles.error}>
          {t(`errors.${error}`)}
        </p>
      )}
      <input type="hidden" name="locale" value={locale} />
      {invitation && (
        <input type="hidden" name="invitation" value={invitation} />
      )}
      <Button
        type="submit"
        name="method"
        value="google"
        variant={hasSession ? 'secondary' : 'primary'}
        size="large"
        wide
        disabled={pending}
      >
        <Icon name="google" />
        {t(hasSession ? 'another' : 'google')}
      </Button>
      {!invitation && (
        <Button
          type="submit"
          name="method"
          value="demo"
          variant="secondary"
          size="large"
          wide
          disabled={pending}
        >
          {t('demo')}
        </Button>
      )}
      {/* Filling the demo takes a couple of seconds. */}
      <p role="status" className={styles.status}>
        {pending && t('pending')}
      </p>
    </form>
  );
}
