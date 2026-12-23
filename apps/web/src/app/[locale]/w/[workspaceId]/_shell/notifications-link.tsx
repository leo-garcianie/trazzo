import { useTranslations } from 'next-intl';
import { Icon } from '@/components/icon/icon';
import { NavLink } from './nav-link';
import styles from './notifications-link.module.css';

/** In the sidebar and in the bar of a phone. */
export function NotificationsLink({
  href,
  unread,
  iconSize,
  className,
}: {
  href: string;
  unread: number;
  iconSize: number;
  className: string;
}) {
  const t = useTranslations('notifications');
  return (
    <NavLink href={href} className={className}>
      <span className={styles.icon}>
        <Icon name="bell" size={iconSize} />
        {unread > 0 && <span className={styles.dot} />}
      </span>
      {t('title')}
      {unread > 0 && (
        <span className="visually-hidden">
          {t('unread', { count: unread })}
        </span>
      )}
    </NavLink>
  );
}
