'use client';

import type { Workspace } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { send } from '@/browser/api';
import { loadPage } from '@/browser/load-page';
import { Button } from '@/components/button/button';
import { ConfirmDialog } from '@/components/dialog/confirm-dialog';

export function LeaveWorkspace({
  workspace: { id, name },
  profileId,
}: {
  workspace: Workspace;
  profileId: string;
}) {
  const t = useTranslations('workspaceSettings');
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button ref={button} variant="secondary" onClick={() => setOpen(true)}>
        {t('leave')}
      </Button>
      {open && (
        <ConfirmDialog
          title={t('leaveTitle', { name })}
          text={t('leaveWarning')}
          labels={{
            cancel: t('cancel'),
            confirm: t('leaveConfirm'),
            pending: t('leaving'),
            failed: (error) =>
              t(error === 'workspace.last_owner' ? 'lastOwner' : 'failed'),
          }}
          run={() => send('DELETE', `/workspaces/${id}/members/${profileId}`)}
          onDone={() => loadPage('/')}
          onClose={() => {
            setOpen(false);
            button.current?.focus();
          }}
        />
      )}
    </>
  );
}
