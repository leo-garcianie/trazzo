import type { Project } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { send } from '@/browser/api';
import { ConfirmDialog } from '@/components/dialog/confirm-dialog';

export function DeleteProject({
  project: { id, workspaceId, name },
  onClose,
}: {
  project: Project;
  onClose: () => void;
}) {
  const t = useTranslations('manageProject');
  const router = useRouter();
  return (
    <ConfirmDialog
      title={t('deleteTitle', { name })}
      text={t('deleteText')}
      labels={{
        cancel: t('cancel'),
        confirm: t('delete'),
        pending: t('deleting'),
        failed: t('failed'),
      }}
      run={() => send('DELETE', `/projects/${id}`)}
      onDone={() => {
        // Where it can be recovered.
        router.push(`/w/${workspaceId}/projects`);
        router.refresh();
      }}
      onClose={onClose}
    />
  );
}
