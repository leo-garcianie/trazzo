import {
  shareLinkSchema,
  type Locale,
  type Project,
  type SaveShareLink,
  type ShareLink,
} from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { ask, send } from '@/browser/api';
import { Button } from '@/components/button/button';
import { CopyLink } from '@/components/copy-link/copy-link';
import { Dialog } from '@/components/dialog/dialog';
import dialogStyles from '@/components/dialog/dialog.module.css';
import { endOfDay, hasExpired, lastDay } from './expiry';
import styles from './share.module.css';

/** Every change is saved as it is made. */
export function ShareDialog({
  project: { id, requiresClientApproval },
  onClose,
}: {
  project: Pick<Project, 'id' | 'requiresClientApproval'>;
  onClose: () => void;
}) {
  const t = useTranslations('share');
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const path = `/projects/${id}/share-link`;
  // Undefined until it arrives, and null when there is none.
  const [link, setLink] = useState<ShareLink | null>();
  const [failed, setFailed] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    let here = true;
    void ask('GET', path, shareLinkSchema).then(({ data, error }) => {
      if (!here) return;
      if (data || error === 'resource.not_found') setLink(data);
      else setFailed(true);
    });
    return () => {
      here = false;
    };
  }, [path]);

  const save = (changes: SaveShareLink) =>
    start(async () => {
      const { data } = await ask('PUT', path, shareLinkSchema, changes);
      setFailed(!data);
      if (data) setLink(data);
    });
  const revoke = () =>
    start(async () => {
      const error = await send('DELETE', path);
      setFailed(error !== null);
      if (error) return;
      setRevoking(false);
      setLink(null);
    });
  const requireApproval = (required: boolean) =>
    start(async () => {
      const changes = { requiresClientApproval: required };
      const error = await send('PATCH', `/projects/${id}`, changes);
      setFailed(error !== null);
      router.refresh();
    });

  return (
    <Dialog
      ref={dialog}
      title={t('title')}
      describedBy="share-text"
      onClose={onClose}
    >
      <p id="share-text" className={dialogStyles.text}>
        {t('text')}
      </p>
      <div className={styles.body}>
        {link === undefined && !failed && <p>{t('loading')}</p>}
        {link === null && (
          <Button disabled={pending} onClick={() => save({})}>
            {t('create')}
          </Button>
        )}
        {link && (
          <>
            <CopyLink
              label={t('link')}
              link={`${window.location.origin}/r/${link.token}`}
              texts={{
                copy: t('copy'),
                copied: t('copied'),
                hint: hasExpired(link.expiresAt) ? t('expired') : t('hint'),
              }}
            />
            <div className={styles.options}>
              <label className={styles.field}>
                {t('expires')}
                <input
                  type="date"
                  min={lastDay(new Date().toISOString())}
                  defaultValue={lastDay(link.expiresAt)}
                  className={dialogStyles.input}
                  onBlur={({ target }) => {
                    if (!target.validity.valid) return;
                    if (target.value === lastDay(link.expiresAt)) return;
                    save({ expiresAt: endOfDay(target.value) });
                  }}
                />
              </label>
              <label className={styles.field}>
                {t('language')}
                <select
                  value={link.locale}
                  className={dialogStyles.input}
                  onChange={({ target }) =>
                    save({ locale: target.value as Locale })
                  }
                >
                  <option value="es">{t('es')}</option>
                  <option value="en">{t('en')}</option>
                </select>
              </label>
            </div>
          </>
        )}
        <label className={styles.approval}>
          <input
            type="checkbox"
            checked={requiresClientApproval}
            disabled={pending}
            onChange={({ target }) => requireApproval(target.checked)}
          />
          <span>
            {t('approval')}
            <small>{t('approvalText')}</small>
          </span>
        </label>
        {link && (
          <div className={styles.actions}>
            <a href={`/r/${link.token}`} target="_blank">
              {t('see')}
            </a>
            {revoking ? (
              <>
                <p role="status">{t('revokeText')}</p>
                <Button disabled={pending} onClick={revoke}>
                  {t('revokeNow')}
                </Button>
                <Button variant="secondary" onClick={() => setRevoking(false)}>
                  {t('keep')}
                </Button>
              </>
            ) : (
              <Button variant="secondary" onClick={() => setRevoking(true)}>
                {t('revoke')}
              </Button>
            )}
          </div>
        )}
        {failed && !pending && (
          <p role="alert" className={styles.error}>
            {t('failed')}
          </p>
        )}
      </div>
      <footer className={dialogStyles.footer}>
        <Button onClick={() => dialog.current?.close()}>{t('done')}</Button>
      </footer>
    </Dialog>
  );
}
