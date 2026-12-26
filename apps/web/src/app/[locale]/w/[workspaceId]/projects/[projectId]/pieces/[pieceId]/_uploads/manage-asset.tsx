'use client';

import type { PieceStatus } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { send } from '@/browser/api';
import { ConfirmDialog } from '@/components/dialog/confirm-dialog';
import { Menu } from '@/components/menu/menu';
import { useNewVersion } from './uploads';

/** What can be done with a file that is already there. */
export function ManageAsset({
  id,
  name,
  status,
}: {
  id: string;
  name: string;
  /** The one of the piece. */
  status: PieceStatus;
}) {
  const t = useTranslations('uploads');
  const router = useRouter();
  const newVersion = useNewVersion();
  const [deleting, setDeleting] = useState(false);
  return (
    <>
      <Menu
        id={`asset-${id}`}
        label={t('options', { name })}
        options={[
          { text: t('newVersion'), run: () => newVersion(id) },
          { text: t('delete'), run: () => setDeleting(true) },
        ]}
      />
      {deleting && (
        <ConfirmDialog
          title={t('deleteTitle', { name })}
          text={t(status === 'approved' ? 'deleteApproved' : 'deleteText')}
          labels={{
            cancel: t('cancel'),
            confirm: t('delete'),
            pending: t('deleting'),
            failed: t('deleteFailed'),
          }}
          run={() => send('DELETE', `/assets/${id}`)}
          onDone={() => router.refresh()}
          onClose={() => {
            setDeleting(false);
            document.getElementById(`asset-${id}`)?.focus();
          }}
        />
      )}
    </>
  );
}
