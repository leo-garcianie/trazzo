import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { enter } from '@/server/actions';
import { LoginOptions } from '../login/login-options';
import styles from '../login/page.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('login');
  return { title: t('demoTitle'), description: t('demoText') };
}

/** To send to someone who only wants to look. It makes nothing until asked. */
export default async function DemoPage() {
  const t = await getTranslations('login');
  return (
    <>
      <h1 className={styles.title}>{t('demoTitle')}</h1>
      <p className={styles.intro}>{t('demoText')}</p>
      <LoginOptions enter={enter} onlyDemo />
    </>
  );
}
