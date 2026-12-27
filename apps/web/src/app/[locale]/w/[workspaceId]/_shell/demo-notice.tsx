import { getTranslations } from 'next-intl/server';
import { getWorkspace } from '@/server/api';
import styles from './demo-notice.module.css';

type Props = Pick<LayoutProps<'/[locale]/w/[workspaceId]'>, 'params'>;

export async function DemoNotice({ params }: Props) {
  const { workspace } = await getWorkspace((await params).workspaceId);
  if (!workspace.demoExpiresAt) return null;
  const t = await getTranslations('workspace');
  return <p className={styles.notice}>{t('demo')}</p>;
}
