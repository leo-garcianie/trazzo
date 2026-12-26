'use client';

import type { BrandKit, Member, Project } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { send } from '@/browser/api';
import { Menu } from '@/components/menu/menu';
import { DeleteProject } from './delete-project';
import { EditProject } from './edit-project';
import styles from './manage.module.css';

const BUTTON = 'project-options';

export function ProjectMenu({
  project,
  members,
  brandKits,
  canDelete,
}: {
  project: Project;
  members: Member[];
  brandKits: Pick<BrandKit, 'id' | 'name'>[];
  canDelete: boolean;
}) {
  const t = useTranslations('manageProject');
  const router = useRouter();
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null);
  const [failed, setFailed] = useState(false);
  const [, startArchiving] = useTransition();
  const archive = () =>
    startArchiving(async () => {
      const error = await send('POST', `/projects/${project.id}/archive`);
      setFailed(error !== null);
      if (!error) router.refresh();
    });
  const close = () => {
    setOpen(null);
    // The option that opened it is hidden again.
    document.getElementById(BUTTON)?.focus();
  };
  return (
    <div>
      <Menu
        id={BUTTON}
        label={t('options')}
        options={[
          { text: t('edit'), run: () => setOpen('edit') },
          {
            text: t('deletedPieces'),
            run: () =>
              router.push(
                `/w/${project.workspaceId}/projects/${project.id}/deleted`,
              ),
          },
          { text: t('archive'), run: archive },
          ...(canDelete
            ? [{ text: t('delete'), run: () => setOpen('delete') }]
            : []),
        ]}
      />
      {failed && (
        <p role="alert" className={styles.error}>
          {t('failed')}
        </p>
      )}
      {open === 'edit' && (
        <EditProject
          project={project}
          members={members}
          brandKits={brandKits}
          onClose={close}
        />
      )}
      {open === 'delete' && <DeleteProject project={project} onClose={close} />}
    </div>
  );
}
