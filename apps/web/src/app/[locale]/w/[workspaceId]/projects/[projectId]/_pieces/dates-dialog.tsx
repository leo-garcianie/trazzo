import type { Piece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/button/button';
import styles from './dialog.module.css';

/** The same as dragging, with exact dates and for any hand. */
export function DatesDialog({
  piece,
  onSave,
  onClose,
}: {
  piece: Piece;
  onSave: (dates: Pick<Piece, 'startsOn' | 'dueOn'>) => void;
  onClose: () => void;
}) {
  const t = useTranslations();
  const dialog = useRef<HTMLDialogElement>(null);
  const [startsOn, setStartsOn] = useState(piece.startsOn ?? '');
  const [dueOn, setDueOn] = useState(piece.dueOn ?? '');
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="dates"
      onClose={onClose}
      className={styles.dialog}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSave({ startsOn: startsOn || null, dueOn: dueOn || null });
          dialog.current?.close();
        }}
      >
        <h2 id="dates" className={styles.title}>
          {t('timeline.datesOf', { title: piece.title })}
        </h2>
        <div className={styles.fields}>
          <label>
            {t('piece.fields.starts')}
            <input
              type="date"
              value={startsOn}
              max={dueOn || undefined}
              onChange={(event) => setStartsOn(event.target.value)}
              className={styles.input}
            />
          </label>
          <label>
            {t('piece.fields.due')}
            <input
              type="date"
              value={dueOn}
              min={startsOn || undefined}
              onChange={(event) => setDueOn(event.target.value)}
              className={styles.input}
            />
          </label>
        </div>
        <footer className={styles.footer}>
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            {t('addPiece.cancel')}
          </Button>
          <Button type="submit">{t('timeline.save')}</Button>
        </footer>
      </form>
    </dialog>
  );
}
