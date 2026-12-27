import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Suspense } from 'react';
import { Logo } from '@/components/logo/logo';
import { PhotosProvider, type Photos } from '@/people/photos';
import { getMembers, getWorkspace } from '@/server/api';
import { DemoNotice } from './_shell/demo-notice';
import { KeepFresh } from './_shell/keep-fresh';
import { PhoneBar } from './_shell/phone-bar';
import { Sidebar } from './_shell/sidebar';
import { LiveNotifications } from './_shell/live-notifications';
import styles from './layout.module.css';

type Props = LayoutProps<'/[locale]/w/[workspaceId]'>;

/** What surrounds everything inside a workspace. */
export default function WorkspaceLayout({ children, params }: Props) {
  const t = useTranslations('workspace');
  return (
    <PhotosProvider photos={getPhotos(params)}>
      <div className={styles.page}>
        <a href="#content" className={styles.skip}>
          {t('skip')}
        </a>
        <header className={styles.side}>
          <Link href="/" className={styles.brand}>
            <Logo />
          </Link>
          <Sidebar params={params} />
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
        <Suspense>
          <KeepFresh />
        </Suspense>
      </div>
    </PhotosProvider>
  );
}

/** Nobody waits for them: until they arrive, or if they fail, initials. */
async function getPhotos(params: Props['params']): Promise<Photos> {
  try {
    const members = await getMembers((await params).workspaceId);
    return Object.fromEntries(
      members.map(({ profileId, photo }) => [profileId, photo]),
    );
  } catch {
    return {};
  }
}

async function Live({ params }: Pick<Props, 'params'>) {
  const { profile } = await getWorkspace((await params).workspaceId);
  return <LiveNotifications profileId={profile.id} />;
}
