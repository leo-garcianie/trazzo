import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Button } from '@/components/button/button';
import { Logo } from '@/components/logo/logo';
import { leave } from '@/server/actions';
import styles from './layout.module.css';

/** What surrounds everything inside a workspace. */
export default function WorkspaceLayout({
  children,
}: LayoutProps<'/[locale]/w/[workspaceId]'>) {
  const t = useTranslations('workspace');
  return (
    <>
      <header className={styles.header}>
        <Link href="/">
          <Logo />
        </Link>
        <form action={leave}>
          <Button type="submit" variant="secondary">
            {t('leave')}
          </Button>
        </form>
      </header>
      <main className={styles.main}>{children}</main>
    </>
  );
}
