import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { getMe } from '@/server/api';
import styles from './page.module.css';

export default async function WorkspacePage({
  params,
}: PageProps<'/[locale]/w/[workspaceId]'>) {
  const { workspaceId } = await params;
  const { profile, workspaces } = await getMe();
  const workspace = workspaces.find(({ id }) => id === workspaceId);
  if (!workspace) notFound();
  const t = await getTranslations('workspace');
  return (
    <>
      <h1 className={styles.title}>{t('hello', { name: profile.fullName })}</h1>
      <p className={styles.name}>{workspace.name}</p>
    </>
  );
}
