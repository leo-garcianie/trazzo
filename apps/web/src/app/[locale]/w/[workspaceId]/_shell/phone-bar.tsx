import { getTranslations } from 'next-intl/server';
import { Icon } from '@/components/icon/icon';
import { SectionIcon } from '@/components/section-icon/section-icon';
import { getUnread } from '@/server/api';
import { NavLink } from './nav-link';
import { NotificationsLink } from './notifications-link';
import styles from './phone-bar.module.css';

type Props = Pick<LayoutProps<'/[locale]/w/[workspaceId]'>, 'params'>;

export async function PhoneBar({ params }: Props) {
  const { workspaceId } = await params;
  const t = await getTranslations('workspace');
  const home = `/w/${workspaceId}`;
  return (
    <nav aria-label={t('nav')} className={styles.bar}>
      <NavLink href={home} className={styles.link}>
        <SectionIcon name="home" size={20} />
        {t('home')}
      </NavLink>
      <NavLink href={`${home}/search`} className={styles.link}>
        <Icon name="search" size={20} />
        {t('search')}
      </NavLink>
      <NotificationsLink
        href={`${home}/notifications`}
        unread={await getUnread()}
        iconSize={20}
        className={styles.link}
      />
      <NavLink href={`${home}/more`} className={styles.link}>
        <Icon name="list" size={20} />
        {t('more')}
      </NavLink>
    </nav>
  );
}
