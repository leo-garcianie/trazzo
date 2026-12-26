import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { Suspense } from 'react';
import { LanguageSelect } from '@/components/language-select/language-select';
import { Logo } from '@/components/logo/logo';
import { getSharedProject } from '@/server/shared-api';
import styles from './layout.module.css';

type Props = LayoutProps<'/[locale]/r/[shareToken]'>;

// The address is the key: neither search engines nor other pages can know it.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

/** What a client sees around the project. */
export default async function ClientLayout({ children, params }: Props) {
  const t = await getTranslations('language');
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Suspense fallback={<span />}>
          <Workspace params={params} />
        </Suspense>
        <LanguageSelect label={t('label')} current={await getLocale()} />
      </header>
      <div className={styles.main}>{children}</div>
      <footer className={styles.footer}>
        <Logo />
      </footer>
    </div>
  );
}

async function Workspace({ params }: Pick<Props, 'params'>) {
  const { shareToken } = await params;
  // If the link does not work, the page is the one to say so.
  const project = await getSharedProject(shareToken).catch(() => null);
  if (!project) return <span />;
  return (
    <Link href={`/r/${shareToken}`} className={styles.workspace}>
      {project.workspaceName}
    </Link>
  );
}
