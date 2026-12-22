'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { send } from '@/browser/api';
import { Button } from '@/components/button/button';
import styles from './manage.module.css';

/** Above a project that is archived or deleted, which can only be read. */
export function ClosedNotice({
  projectId,
  text,
  canRestore,
}: {
  projectId: string;
  text: string;
  canRestore: boolean;
}) {
  const t = useTranslations('manageProject');
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startRestoring] = useTransition();
  const restore = () =>
    startRestoring(async () => {
      const error = await send('POST', `/projects/${projectId}/restore`);
      setError(error);
      if (!error) router.refresh();
    });
  return (
    <div className={styles.notice}>
      <p>{text}</p>
      {canRestore && (
        <Button variant="secondary" disabled={pending} onClick={restore}>
          {t(pending ? 'restoring' : 'restore')}
        </Button>
      )}
      {error && !pending && (
        <p role="alert" className={styles.error}>
          {t(error === 'plan.projects_limit' ? 'noRoom' : 'failed')}
        </p>
      )}
    </div>
  );
}
