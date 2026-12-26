'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { KitDialog } from './kit-dialog';

export function NewKit({ workspaceId }: { workspaceId: string }) {
  const t = useTranslations('brandKits');
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button ref={button} onClick={() => setOpen(true)}>
        <Icon name="plus" />
        {t('new')}
      </Button>
      {open && (
        <KitDialog
          workspaceId={workspaceId}
          onClose={() => {
            setOpen(false);
            button.current?.focus();
          }}
        />
      )}
    </>
  );
}
