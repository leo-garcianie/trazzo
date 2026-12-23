'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useState } from 'react';
import styles from './plan.module.css';

const EVERY = 2000;
const TIMES = 20;

/** Asks for the plan until it changes, and the page takes this away. */
export function WaitForPayment() {
  const t = useTranslations('plan');
  const router = useRouter();
  const refresh = useEffectEvent(() => router.refresh());
  const [asked, setAsked] = useState(0);
  const isOver = asked >= TIMES;
  useEffect(() => {
    if (isOver) return;
    const timer = setTimeout(() => {
      refresh();
      setAsked(asked + 1);
    }, EVERY);
    return () => clearTimeout(timer);
  }, [asked, isOver]);
  return (
    <p role="status" className={styles.notice}>
      {t(isOver ? 'stillWaiting' : 'waiting')}
    </p>
  );
}
