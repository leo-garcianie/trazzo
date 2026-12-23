'use client';

import type { BrandKit } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { send } from '@/browser/api';
import { ConfirmDialog } from '@/components/dialog/confirm-dialog';
import { Menu } from '@/components/menu/menu';
import { KitDialog } from './kit-dialog';

export function KitMenu({ kit }: { kit: BrandKit }) {
  const { id, name, workspaceId } = kit;
  const t = useTranslations('brandKits');
  const router = useRouter();
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null);
  const button = `kit-${id}-options`;
  const close = () => {
    setOpen(null);
    // The option that opened it is hidden again.
    document.getElementById(button)?.focus();
  };
  return (
    <>
      <Menu
        id={button}
        label={t('options', { name })}
        options={[
          { text: t('edit'), run: () => setOpen('edit') },
          { text: t('delete'), run: () => setOpen('delete') },
        ]}
      />
      {open === 'edit' && (
        <KitDialog workspaceId={workspaceId} kit={kit} onClose={close} />
      )}
      {open === 'delete' && (
        <ConfirmDialog
          title={t('deleteTitle', { name })}
          text={t('deleteText')}
          labels={{
            cancel: t('cancel'),
            confirm: t('delete'),
            pending: t('deleting'),
            failed: t('failed'),
          }}
          run={() => send('DELETE', `/brand-kits/${id}`)}
          onDone={() => router.refresh()}
          onClose={close}
        />
      )}
    </>
  );
}
