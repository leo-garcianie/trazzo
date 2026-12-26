import { getTranslations } from 'next-intl/server';
import { Icon } from '@/components/icon/icon';
import { SectionIcon } from '@/components/section-icon/section-icon';
import { NavLink } from './nav-link';
import { UnreadDot, UnreadText } from './unread';
import styles from './phone-bar.module.css';

type Props = Pick<LayoutProps<'/[locale]/w/[workspaceId]'>, 'params'>;

export async function PhoneBar({ params }: Props) {
  const { workspaceId } = await params;
  const t = await getTranslations();
  const home = `/w/${workspaceId}`;
  return (
    <nav aria-label={t('workspace.nav')} className={styles.bar}>
      <NavLink href={home} className={styles.link}>
        <SectionIcon name="home" size={20} />
        {t('workspace.home')}
      </NavLink>
      <NavLink href={`${home}/search`} className={styles.link}>
        <Icon name="search" size={20} />
        {t('workspace.search')}
      </NavLink>
      <NavLink href={`${home}/notifications`} className={styles.link}>
        <UnreadDot>
          <Icon name="bell" size={20} />
        </UnreadDot>
        {t('notifications.title')}
        <UnreadText />
      </NavLink>
      <NavLink href={`${home}/more`} className={styles.link}>
        <Icon name="list" size={20} />
        {t('workspace.more')}
      </NavLink>
    </nav>
  );
}
