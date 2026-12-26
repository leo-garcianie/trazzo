'use client';

import type { Project } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { ShareDialog } from './share-dialog';

export function Share({
  project,
}: {
  project: Pick<Project, 'id' | 'requiresClientApproval'>;
}) {
  const t = useTranslations('share');
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button ref={button} variant="secondary" onClick={() => setOpen(true)}>
        <Icon name="link" />
        {t('open')}
      </Button>
      {open && (
        <ShareDialog
          project={project}
          onClose={() => {
            setOpen(false);
            button.current?.focus();
          }}
        />
      )}
    </>
  );
}
