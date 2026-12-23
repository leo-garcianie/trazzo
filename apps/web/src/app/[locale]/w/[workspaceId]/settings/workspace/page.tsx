import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { getWorkspace } from '@/server/api';
import { CreateWorkspace } from '@/workspaces/create-workspace';
import styles from '../settings.module.css';
import { LeaveWorkspace } from './leave-workspace';
import { WorkspaceForm } from './workspace-form';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings');
  return { title: t('workspace') };
}

export default async function WorkspacePage({
  params,
}: PageProps<'/[locale]/w/[workspaceId]/settings/workspace'>) {
  const { workspaceId } = await params;
  const { profile, workspace } = await getWorkspace(workspaceId);
  const t = await getTranslations('workspaceSettings');
  const { workspaceSettings, createWorkspace } = await getMessages();
  return (
    <NextIntlClientProvider messages={{ workspaceSettings, createWorkspace }}>
      <div className={styles.sections}>
        {workspace.role === 'owner' ? (
          <WorkspaceForm workspace={workspace} />
        ) : (
          <p className={styles.text}>
            {t('onlyOwners', { name: workspace.name })}
          </p>
        )}
        {/* A demo is one workspace, and it is deleted by itself. */}
        {!workspace.demoExpiresAt && (
          <>
            <section className={styles.section}>
              <h2 className={styles.heading}>{t('another')}</h2>
              <p className={styles.text}>{t('anotherText')}</p>
              <CreateWorkspace />
            </section>
            <section className={styles.section}>
              <h2 className={styles.heading}>{t('leave')}</h2>
              <p className={styles.text}>{t('leaveText')}</p>
              <LeaveWorkspace workspace={workspace} profileId={profile.id} />
            </section>
          </>
        )}
      </div>
    </NextIntlClientProvider>
  );
}
