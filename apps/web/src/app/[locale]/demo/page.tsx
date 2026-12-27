import type { Metadata } from 'next';
import { useLocale, useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { enter } from '@/server/actions';
import { EnterDemo } from './enter-demo';
import styles from './page.module.css';
import { Preparing } from './preparing';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('login');
  return { title: t('demoTitle'), description: t('demoText') };
}

/** To send to someone who only wants to look. It opens their own copy. */
export default function DemoPage() {
  const t = useTranslations('login');
  return (
    <main className={styles.page}>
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
        <Preparing title={t('preparing')} text={t('preparingText')} />
      </EnterDemo>
    </main>
  );
}
