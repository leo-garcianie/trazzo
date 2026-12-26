import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { Avatar } from '@/components/avatar/avatar';
import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { LanguageSelect } from '@/components/language-select/language-select';
import { SectionIcon } from '@/components/section-icon/section-icon';
import { leave, saveLanguage } from '@/server/actions';
import { getWorkspace } from '@/server/api';
import { env } from '@/server/env';
import { WorkspaceList } from '../_shell/workspace-list';
import styles from './page.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('workspace');
  return { title: t('more') };
}

/** What does not fit in the bar of a phone. */
export default async function MorePage({
  params,
}: PageProps<'/[locale]/w/[workspaceId]/more'>) {
  const { workspaceId } = await params;
  const { profile, workspace, workspaces } = await getWorkspace(workspaceId);
  const t = await getTranslations();
  return (
    <div className={styles.more}>
      <header className={styles.person}>
        <Avatar id={profile.id} name={profile.fullName} size="large" />
        <div>
          <h1 className={styles.name}>{profile.fullName}</h1>
          <p className={styles.workspace}>{workspace.name}</p>
        </div>
      </header>
      <nav aria-label={t('workspace.sections')} className={styles.sections}>
        <Link href={`/w/${workspaceId}/briefs`} className={styles.section}>
          <SectionIcon name="brief" size={20} />
          {t('briefs.title')}
        </Link>
        <Link href={`/w/${workspaceId}/creatives`} className={styles.section}>
          <SectionIcon name="creative" size={20} />
          {t('creatives.title')}
        </Link>
        <Link href={`/w/${workspaceId}/activity`} className={styles.section}>
          <Icon name="activity" size={20} />
          {t('activity.title')}
        </Link>
        <Link
          href={`/w/${workspaceId}/settings/profile`}
          className={styles.section}
        >
          <Icon name="settings" size={20} />
          {t('settings.title')}
        </Link>
      </nav>
      <WorkspaceList workspaces={workspaces} current={workspaceId} />
      <LanguageSelect
        label={t('language.label')}
        current={await getLocale()}
        save={saveLanguage}
      />
      {!env().DEMO_ONLY && (
        <form action={leave}>
          <Button type="submit" variant="secondary" size="large" wide>
            <Icon name="leave" />
            {t('workspace.leave')}
          </Button>
        </form>
      )}
    </div>
  );
}
