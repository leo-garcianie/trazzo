import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition, type SubmitEvent } from 'react';
import { Button } from '@/components/button/button';
import { Dialog } from '@/components/dialog/dialog';
import styles from '@/components/dialog/dialog.module.css';
import type { ReviewError } from './review-actions';

/** Nobody can fix what they are not told. */
export function RequestChanges({
  title,
  onSend,
  onClose,
}: {
  title: string;
  onSend: (comment: string) => Promise<ReviewError | null>;
  onClose: () => void;
}) {
  const t = useTranslations('review');
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<ReviewError | null>(null);
  const [pending, start] = useTransition();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const comment = (form.get('comment') as string).trim();
    if (!comment) return;
    start(async () => {
      const error = await onSend(comment);
      setError(error);
      if (!error) dialog.current?.close();
    });
  }

  return (
    <Dialog ref={dialog} title={title} onClose={onClose}>
      <form onSubmit={submit}>
        <div className={styles.fields}>
          <label className={styles.wide}>
            {t('what')}
            <textarea
              name="comment"
              rows={4}
              required
              maxLength={5000}
              className={styles.input}
            />
          </label>
        </div>
        {error && !pending && (
          <p role="alert" className={styles.error}>
            {t(`errors.${error}`)}
          </p>
        )}
        <footer className={styles.footer}>
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            {t('cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {t(pending ? 'sending' : 'send')}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
