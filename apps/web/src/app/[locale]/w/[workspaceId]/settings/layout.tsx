import { useTranslations } from 'next-intl';
import { Suspense, use } from 'react';
import { NavLink } from '../_shell/nav-link';
import styles from './settings.module.css';

type Props = LayoutProps<'/[locale]/w/[workspaceId]/settings'>;

export default function SettingsLayout({ children, params }: Props) {
  const t = useTranslations('settings');
  return (
    <div className={styles.settings}>
      <h1 className={styles.title}>{t('title')}</h1>
      <Suspense>
        <Tabs params={params} />
      </Suspense>
      {children}
    </div>
  );
}

function Tabs({ params }: Pick<Props, 'params'>) {
  const { workspaceId } = use(params);
  const t = useTranslations('settings');
  return (
    <nav aria-label={t('title')} className={styles.tabs}>
      {(['profile', 'workspace', 'members', 'brand-kits', 'plan'] as const).map(
        (tab) => (
          <NavLink
            key={tab}
            href={`/w/${workspaceId}/settings/${tab}`}
            className={styles.tab}
          >
            {t(tab)}
          </NavLink>
        ),
      )}
    </nav>
  );
}
