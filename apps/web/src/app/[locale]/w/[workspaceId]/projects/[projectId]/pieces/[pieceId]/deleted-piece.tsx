import type { Piece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { send } from '@/browser/api';
import { Button } from '@/components/button/button';
import styles from './page.module.css';

export function DeletedPiece({
  piece: { id, title },
  onRestored,
}: {
  piece: Piece;
  onRestored: () => void;
}) {
  const t = useTranslations('managePiece');
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const undo = () =>
    start(async () => {
      const error = await send('POST', `/pieces/${id}/restore`);
      setFailed(error !== null);
      if (error) return;
      start(() => {
        onRestored();
        router.refresh();
      });
    });
  return (
    <div className={styles.deleted}>
      <h1>{t('deleted', { title })}</h1>
      <Button variant="secondary" disabled={pending} onClick={undo}>
        {t(pending ? 'undoing' : 'undo')}
      </Button>
      {failed && !pending && (
        <p role="alert" className={styles.error}>
          {t('failed')}
        </p>
      )}
    </div>
  );
}
