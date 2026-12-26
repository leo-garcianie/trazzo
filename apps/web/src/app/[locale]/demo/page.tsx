import type { Metadata } from 'next';
import { useLocale, useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { HomeLoading } from '@/components/loading/shapes';
import { Logo } from '@/components/logo/logo';
import { enter } from '@/server/actions';
import { Menu } from '../w/[workspaceId]/_shell/sidebar';
import styles from '../w/[workspaceId]/layout.module.css';
import { EnterDemo } from './enter-demo';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('login');
  return { title: t('demoTitle'), description: t('demoText') };
}

/**
 * To send to someone who only wants to look. It looks like the first page of
 * the workspace, which takes its place as soon as their copy is ready.
 */
export default function DemoPage() {
  const t = useTranslations('login');
  return (
    <div className={styles.page}>
      <header className={styles.side}>
        <div className={styles.brand}>
          <Logo />
        </div>
        <Menu />
      </header>
      <div className={styles.content}>
        <main className={styles.main}>
          <h1 className="visually-hidden">{t('demoTitle')}</h1>
          <EnterDemo
            enter={enter}
            locale={useLocale()}
            texts={{
              title: t('demoError'),
              retry: t('retry'),
              busy: t('errors.busy'),
              failed: t('errors.failed'),
            }}
          >
            <HomeLoading />
          </EnterDemo>
        </main>
      </div>
    </div>
  );
}
