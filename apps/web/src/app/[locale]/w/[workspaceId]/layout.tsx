import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Suspense } from 'react';
import { Logo } from '@/components/logo/logo';
import { DemoNotice } from './_shell/demo-notice';
import { PhoneBar } from './_shell/phone-bar';
import { Sidebar } from './_shell/sidebar';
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
    </div>
  );
}
