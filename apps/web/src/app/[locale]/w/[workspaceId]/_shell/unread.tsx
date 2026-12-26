import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { getUnread } from '@/server/api';
import styles from './unread.module.css';

/** The icon of the notifications. It does not wait to know if there are new. */
export const UnreadDot = ({
  known = true,
  children,
}: {
  known?: boolean;
  children: ReactNode;
}) => (
  <span className={styles.icon}>
    {children}
    {known && (
      <Suspense>
        <Dot />
      </Suspense>
    )}
  </span>
);

const Dot = async () =>
  (await getUnread()) > 0 && <span className={styles.dot} />;

/** The same, for a screen reader. */
export const UnreadText = () => (
  <Suspense>
    <Count />
  </Suspense>
);

async function Count() {
  const t = await getTranslations('notifications');
  const count = await getUnread();
  return (
    count > 0 && (
      <span className="visually-hidden">{t('unread', { count })}</span>
    )
  );
}
