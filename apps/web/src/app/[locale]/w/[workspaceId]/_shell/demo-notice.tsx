import { getFormatter, getTranslations } from 'next-intl/server';
import { getWorkspace } from '@/server/api';
import styles from './demo-notice.module.css';

type Props = Pick<LayoutProps<'/[locale]/w/[workspaceId]'>, 'params'>;

export async function DemoNotice({ params }: Props) {
  const { profile, workspace } = await getWorkspace((await params).workspaceId);
  if (!workspace.demoExpiresAt) return null;
  const t = await getTranslations('workspace');
  const format = await getFormatter();
  const date = format.dateTime(new Date(workspace.demoExpiresAt), {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: 'numeric',
    timeZone: profile.timezone,
  });
  return <p className={styles.notice}>{t('demo', { date })}</p>;
}
