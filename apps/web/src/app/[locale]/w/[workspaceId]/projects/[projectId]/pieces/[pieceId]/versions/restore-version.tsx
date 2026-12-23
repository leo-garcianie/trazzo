'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { send } from '@/browser/api';
import { Button } from '@/components/button/button';
import { ConfirmDialog } from '@/components/dialog/confirm-dialog';

export function RestoreVersion({
  id,
  number,
  next,
  isApproved,
  href,
}: {
  id: string;
  number: number;
  /** The number it will have. */
  next: number;
  isApproved: boolean;
  /** The piece, where they see the result. */
  href: string;
}) {
  const t = useTranslations('versions');
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button onClick={() => setAsking(true)}>{t('restore')}</Button>
      {asking && (
        <ConfirmDialog
          title={t('restoreTitle', { number })}
          text={t(isApproved ? 'restoreApproved' : 'restoreText', { next })}
          labels={{
            cancel: t('cancel'),
            confirm: t('restore'),
            pending: t('restoring'),
            failed: t('failed'),
          }}
          run={() => send('POST', `/document-versions/${id}/restore`)}
          onDone={() => {
            router.push(href);
            router.refresh();
          }}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}
