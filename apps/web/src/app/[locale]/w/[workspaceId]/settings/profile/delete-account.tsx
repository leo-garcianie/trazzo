'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition } from 'react';
import { z } from 'zod';
import { ask } from '@/browser/api';
import { Button } from '@/components/button/button';
import { Dialog } from '@/components/dialog/dialog';
import dialogStyles from '@/components/dialog/dialog.module.css';

/** What the API says when some would be left without an owner. */
const onlyOwnerSchema = z.object({
  workspaces: z.array(
    z.object({ id: z.string(), name: z.string(), people: z.int() }),
  ),
});
type Orphans = z.infer<typeof onlyOwnerSchema>['workspaces'];

/** Before deleting a workspace with the account, it says which ones. */
export function DeleteAccount({ leave }: { leave: () => Promise<void> }) {
  const t = useTranslations('profile');
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [orphans, setOrphans] = useState<Orphans>([]);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const remove = () =>
    start(async () => {
      const { error, details } = await ask('DELETE', '/me', z.null(), {
        deleteWorkspaces: orphans.map(({ id }) => id),
      });
      if (!error) return leave();
      const parsed = onlyOwnerSchema.safeParse(details);
      const isAsking = error === 'account.only_owner' && parsed.success;
      if (isAsking) setOrphans(parsed.data.workspaces);
      setFailed(!isAsking);
    });
  return (
    <>
      <Button ref={button} variant="secondary" onClick={() => setOpen(true)}>
        {t('delete')}
      </Button>
      {open && (
        <Dialog
          ref={dialog}
          title={t('deleteTitle')}
          describedBy="delete-account"
          onClose={() => {
            setOpen(false);
            setOrphans([]);
            setFailed(false);
            button.current?.focus();
          }}
        >
          <div
            id="delete-account"
            aria-live="polite"
            className={dialogStyles.text}
          >
            {orphans.length === 0 ? (
              <p>{t('deleteWarning')}</p>
            ) : (
              <>
                <p>{t('orphans')}</p>
                <ul>
                  {orphans.map(({ id, name, people }) => (
                    <li key={id}>{t('orphan', { name, people })}</li>
                  ))}
                </ul>
                <p>{t('handOver')}</p>
              </>
            )}
          </div>
          {failed && !pending && (
            <p role="alert" className={dialogStyles.error}>
              {t('deleteFailed')}
            </p>
          )}
          <footer className={dialogStyles.footer}>
            <Button variant="secondary" onClick={() => dialog.current?.close()}>
              {t('cancel')}
            </Button>
            <Button disabled={pending} onClick={remove}>
              {t(orphans.length === 0 ? 'confirm' : 'confirmAll')}
            </Button>
          </footer>
        </Dialog>
      )}
    </>
  );
}
