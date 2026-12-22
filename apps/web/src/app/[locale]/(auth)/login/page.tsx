import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { enter } from '@/server/actions';
import { LoginOptions } from './login-options';
import styles from './page.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('login');
  return { title: t('title') };
}

type Props = PageProps<'/[locale]/login'>;

export default async function LoginPage({ searchParams }: Props) {
  const t = await getTranslations('login');
  return (
    <>
      <h1 className={styles.title}>{t('title')}</h1>
      <p className={styles.intro}>{t('intro')}</p>
      <Suspense>
        <GoogleError searchParams={searchParams} />
      </Suspense>
      <LoginOptions enter={enter} />
    </>
  );
}

/** Coming back from Google did not work: see auth/callback. */
async function GoogleError({ searchParams }: Pick<Props, 'searchParams'>) {
  if ((await searchParams).failed === undefined) return null;
  const t = await getTranslations('login');
  return (
    <p role="alert" className={styles.error}>
      {t('errors.failed')}
    </p>
  );
}
