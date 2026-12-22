import { getLocale, getTranslations } from 'next-intl/server';
import { LanguageSelect } from '@/components/language-select/language-select';
import { Logo } from '@/components/logo/logo';
import styles from './layout.module.css';

/** What surrounds everything that is done before entering. */
export default async function AuthLayout({
  children,
}: LayoutProps<'/[locale]'>) {
  const t = await getTranslations();
  return (
    <div className={styles.page}>
      <div className={styles.side}>
        <header className={styles.header}>
          <Logo />
          <LanguageSelect
            label={t('language.label')}
            current={await getLocale()}
          />
        </header>
        <main className={styles.main}>{children}</main>
      </div>
      <aside className={styles.poster}>
        <p className={styles.motto}>{t('login.motto')}</p>
        <svg viewBox="4 14 72 52" aria-hidden="true" className={styles.hills}>
          <circle cx="46" cy="32" r="14" />
          <path d="M4 66V56c12-12 24-10 34-2s24 6 38-6v18z" />
          <path d="M4 66v-4c18-7 40-4 72 0v4z" />
        </svg>
      </aside>
    </div>
  );
}
