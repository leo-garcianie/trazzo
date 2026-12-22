import { getTranslations } from 'next-intl/server';
import { Cover } from '@/components/cover/cover';
import { SectionIcon } from '@/components/section-icon/section-icon';
import { countPieces } from '@/projects/project-status';
import { getProjects } from '@/server/api';
import { AccountMenu } from './account-menu';
import { NavLink } from './nav-link';
import styles from './sidebar.module.css';

type Props = Pick<LayoutProps<'/[locale]/w/[workspaceId]'>, 'params'>;

/** Only in wide screens. A phone has PhoneBar. */
export async function Sidebar({ params }: Props) {
  const { workspaceId } = await params;
  const t = await getTranslations('workspace');
  const projects = await getProjects(workspaceId);
  const home = `/w/${workspaceId}`;
  return (
    <div className={styles.sidebar}>
      <nav aria-label={t('nav')} className={styles.nav}>
        <NavLink href={home} className={styles.link}>
          <SectionIcon name="home" />
          {t('home')}
        </NavLink>
        <hr className={styles.line} />
        <h2 id="sidebar-projects" className={styles.heading}>
          {t('projects')}
        </h2>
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
