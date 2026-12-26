'use client';

import { unstable_rethrow } from 'next/navigation';
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  type ReactNode,
} from 'react';
import { Button } from '@/components/button/button';
import type { EnterError } from '@/server/actions';
import styles from './enter-demo.module.css';

/**
 * Enters by itself. Only in a browser, so a robot that reads the page does not
 * make a workspace. If it works, it goes to it.
 */
export function EnterDemo({
  enter,
  locale,
  texts,
  children,
}: {
  enter: (last: EnterError | null, form: FormData) => Promise<EnterError>;
  locale: string;
  texts: Record<'title' | 'retry' | EnterError, string>;
  /** While it enters. */
  children: ReactNode;
}) {
  const [error, action, pending] = useActionState(
    async (last: EnterError | null, form: FormData) => {
      try {
        return await enter(last, form);
      } catch (error) {
        // Going to the demo also comes this way. The rest is the network.
        unstable_rethrow(error);
        return 'failed';
      }
    },
    null,
  );
  const started = useRef(false);
  const start = () => {
    const form = new FormData();
    form.set('method', 'demo');
    form.set('locale', locale);
    startTransition(() => action(form));
  };
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    start();
  });
  if (!error || pending) return children;
  return (
    <div role="alert" className={styles.error}>
      <p className={styles.title}>{texts.title}</p>
      <p>{texts[error]}</p>
      <Button onClick={start}>{texts.retry}</Button>
    </div>
  );
}
