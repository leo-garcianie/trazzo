import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import styles from './page.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('login');
  return { title: t('title') };
}

export default async function LoginPage() {
  const t = await getTranslations('login');
  return (
    <>
      <h1 className={styles.title}>{t('title')}</h1>
      <p className={styles.intro}>{t('intro')}</p>
      <div className={styles.options}>
        {/* They start working with the sessions, in the next change. */}
        <Button size="large" wide disabled>
          <Icon name="google" />
          {t('google')}
        </Button>
        <Button variant="secondary" size="large" wide disabled>
          {t('demo')}
        </Button>
      </div>
    </>
  );
}
