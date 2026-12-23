import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Suspense } from 'react';
import { Logo } from '@/components/logo/logo';
import { getWorkspace } from '@/server/api';
import { DemoNotice } from './_shell/demo-notice';
import { PhoneBar } from './_shell/phone-bar';
import { Sidebar } from './_shell/sidebar';
import { LiveNotifications } from './_shell/live-notifications';
import styles from './layout.module.css';

/** What surrounds everything inside a workspace. */
export default function WorkspaceLayout({
  children,
  params,
}: LayoutProps<'/[locale]/w/[workspaceId]'>) {
  const t = useTranslations('workspace');
  return (
    <div className={styles.page}>
      <a href="#content" className={styles.skip}>
        {t('skip')}
      </a>
      <header className={styles.side}>
        <Link href="/" className={styles.brand}>
          <Logo />
        </Link>
        <Suspense>
          <Sidebar params={params} />
        </Suspense>
      </header>
      <div className={styles.content}>
        <Suspense>
          <DemoNotice params={params} />
        </Suspense>
        <main id="content" tabIndex={-1} className={styles.main}>
          {children}
        </main>
      </div>
      <Suspense>
        <PhoneBar params={params} />
      </Suspense>
      <Suspense>
        <Live params={params} />
      </Suspense>
    </div>
  );
}

async function Live({
  params,
}: Pick<LayoutProps<'/[locale]/w/[workspaceId]'>, 'params'>) {
  const { profile } = await getWorkspace((await params).workspaceId);
  return <LiveNotifications profileId={profile.id} />;
}
