import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { Cover } from '@/components/cover/cover';
import { Icon } from '@/components/icon/icon';
import { SectionIcon } from '@/components/section-icon/section-icon';
import { countPieces } from '@/projects/project-status';
import { getProjects, getUnread, getWorkspace } from '@/server/api';
import { AccountMenu } from './account-menu';
import { NavLink } from './nav-link';
import { NotificationsLink } from './notifications-link';
import styles from './sidebar.module.css';

type Props = Pick<LayoutProps<'/[locale]/w/[workspaceId]'>, 'params'>;

/** Only in wide screens. A phone has PhoneBar. */
export async function Sidebar({ params }: Props) {
  const { workspaceId } = await params;
  const t = await getTranslations();
  const [{ workspace }, projects, unread] = await Promise.all([
    getWorkspace(workspaceId),
    getProjects(workspaceId),
    getUnread(),
  ]);
  const home = `/w/${workspaceId}`;
  return (
    <div className={styles.sidebar}>
      <nav aria-label={t('workspace.nav')} className={styles.nav}>
        <NavLink href={home} className={styles.link}>
          <SectionIcon name="home" />
          {t('workspace.home')}
        </NavLink>
        <NavLink href={`${home}/search`} className={styles.link}>
          <Icon name="search" size={16} />
          {t('search.title')}
        </NavLink>
        <NavLink href={`${home}/briefs`} className={styles.link}>
          <SectionIcon name="brief" />
          {t('briefs.title')}
        </NavLink>
        <NavLink href={`${home}/creatives`} className={styles.link}>
          <SectionIcon name="creative" />
          {t('creatives.title')}
        </NavLink>
        <NavLink href={`${home}/activity`} className={styles.link}>
          <Icon name="activity" size={16} />
          {t('activity.title')}
        </NavLink>
        <NotificationsLink
          href={`${home}/notifications`}
          unread={unread}
          iconSize={16}
          className={styles.link}
        />
        <NavLink
          href={`${home}/settings/profile`}
          section={`${home}/settings`}
          className={styles.link}
        >
          <Icon name="settings" size={16} />
          {t('settings.title')}
        </NavLink>
        <hr className={styles.line} />
        <div className={styles.heading}>
          <h2 id="sidebar-projects" className={styles.title}>
            {t('workspace.projects')}
          </h2>
          {workspace.role !== 'viewer' && (
            <Link
              href={`${home}/projects/new`}
              aria-label={t('newProject.title')}
              className={styles.add}
            >
              <Icon name="plus" size={14} />
            </Link>
          )}
        </div>
        <ul aria-labelledby="sidebar-projects" className={styles.projects}>
          {projects.map(({ id, name, cover, pieces }) => (
            <li key={id}>
              <NavLink href={`${home}/projects/${id}`} className={styles.link}>
                <span className={styles.cover}>
                  <Cover cover={cover} />
                </span>
                <span className={styles.name}>{name}</span>
                <span className={styles.count}>{countPieces(pieces)}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <AccountMenu workspaceId={workspaceId} />
    </div>
  );
}
