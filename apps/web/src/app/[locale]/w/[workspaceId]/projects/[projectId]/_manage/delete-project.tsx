import type { Project } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { send } from '@/browser/api';
import { Button } from '@/components/button/button';
import { Dialog } from '@/components/dialog/dialog';
import styles from '@/components/dialog/dialog.module.css';

export function DeleteProject({
  project: { id, workspaceId, name },
  onClose,
}: {
  project: Project;
  onClose: () => void;
}) {
  const t = useTranslations('manageProject');
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startDeleting] = useTransition();
  const remove = () =>
    startDeleting(async () => {
      const error = await send('DELETE', `/projects/${id}`);
      setFailed(error !== null);
      if (error) return;
      // Where it can be recovered.
      router.push(`/w/${workspaceId}/projects`);
      router.refresh();
    });
  return (
    <Dialog
      ref={dialog}
      title={t('deleteTitle', { name })}
      describedBy="delete-project-text"
      onClose={onClose}
    >
      <p id="delete-project-text" className={styles.text}>
        {t('deleteText')}
      </p>
      {failed && !pending && (
        <p role="alert" className={styles.error}>
          {t('failed')}
        </p>
      )}
      <footer className={styles.footer}>
        <Button variant="secondary" onClick={() => dialog.current?.close()}>
          {t('cancel')}
        </Button>
        <Button disabled={pending} onClick={remove}>
          {t(pending ? 'deleting' : 'delete')}
        </Button>
      </footer>
    </Dialog>
  );
}
