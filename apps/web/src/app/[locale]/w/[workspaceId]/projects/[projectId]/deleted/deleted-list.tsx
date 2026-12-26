'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { send } from '@/browser/api';
import { Button } from '@/components/button/button';
import { useDueDate } from '@/projects/use-due-date';
import styles from './deleted-list.module.css';

type Deleted = { id: string; title: string; goneOn: string };

export function DeletedList({
  pieces,
  today,
}: {
  pieces: Deleted[];
  today: string;
}) {
  return (
    <ul className={styles.list}>
      {pieces.map((piece) => (
        <Row key={piece.id} piece={piece} today={today} />
      ))}
    </ul>
  );
}

function Row({
  piece: { id, title, goneOn },
  today,
}: {
  piece: Deleted;
  today: string;
}) {
  const t = useTranslations('deletedPieces');
  const router = useRouter();
  const date = useDueDate(today);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const restore = () =>
    start(async () => {
      const error = await send('POST', `/pieces/${id}/restore`);
      setFailed(error !== null);
      if (error) return;
      // This row goes away, and the focus with it.
      document.getElementById('content')?.focus();
      router.refresh();
    });
  return (
    <li className={styles.row}>
      <div className={styles.text}>
        <p className={styles.name}>{title}</p>
        <p className={styles.state}>{t('goneOn', { date: date(goneOn) })}</p>
        {failed && !pending && (
          <p role="alert" className={styles.error}>
            {t('failed')}
          </p>
        )}
      </div>
      <Button
        variant="secondary"
        disabled={pending}
        onClick={restore}
        aria-label={pending ? undefined : t('restoreOne', { title })}
      >
        {t(pending ? 'restoring' : 'restore')}
      </Button>
    </li>
  );
}
