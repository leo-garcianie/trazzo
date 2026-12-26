import { clientIdentitySchema } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition } from 'react';
import { send } from '@/browser/api';
import { Button } from '@/components/button/button';
import { Dialog } from '@/components/dialog/dialog';
import { byLink } from './by-link';
import styles from '@/components/dialog/dialog.module.css';

/** What they do is signed with this. It is asked once. */
export function IdentityDialog({
  shareToken,
  onClose,
}: {
  shareToken: string;
  onClose: (known: boolean) => void;
}) {
  const t = useTranslations('client');
  const dialog = useRef<HTMLDialogElement>(null);
  const known = useRef(false);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Dialog
      ref={dialog}
      title={t('who')}
      describedBy="who-text"
      onClose={() => onClose(known.current)}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const form = Object.fromEntries(new FormData(event.currentTarget));
          start(async () => {
            const who = clientIdentitySchema.safeParse(form);
            const error = who.success
              ? await send(
                  'POST',
                  '/shared/identity',
                  who.data,
                  byLink(shareToken),
                )
              : 'invalid';
            setFailed(error !== null);
            if (error) return;
            known.current = true;
            dialog.current?.close();
          });
        }}
      >
        <p id="who-text" className={styles.text}>
          {t('whoText')}
        </p>
        <div className={styles.fields}>
          <label className={styles.wide}>
            {t('name')}
            <input
              name="name"
              required
              pattern=".*\S.*"
              maxLength={120}
              autoComplete="name"
              className={styles.input}
            />
          </label>
          <label className={styles.wide}>
            {t('email')}
            <input
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              className={styles.input}
            />
          </label>
        </div>
        {failed && !pending && (
          <p role="alert" className={styles.error}>
            {t('whoFailed')}
          </p>
        )}
        <footer className={styles.footer}>
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            {t('cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {t('continue')}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
