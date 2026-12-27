import { NextIntlClientProvider, useTranslations } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { Suspense, use, type ReactNode } from 'react';
import { Cover } from '@/components/cover/cover';
import { Icon } from '@/components/icon/icon';
import { AccountLoading, ProjectsLoading } from '@/components/loading/shapes';
import { SectionIcon } from '@/components/section-icon/section-icon';
import { NewProject } from '@/projects/new-project/new-project';
import { countPieces } from '@/projects/project-status';
import { getProjects, getWorkspace } from '@/server/api';
import { AccountMenu } from './account-menu';
import { NavLink } from './nav-link';
import { UnreadDot, UnreadText } from './unread';
import styles from './sidebar.module.css';

type Props = Pick<LayoutProps<'/[locale]/w/[workspaceId]'>, 'params'>;

/**
 * Only in wide screens. A phone has PhoneBar. The menu is always the same, so
 * it is there from the start: only what is of the workspace arrives later.
 */
export function Sidebar({ params }: Props) {
  return (
    <Suspense fallback={<Menu />}>
      <WorkspaceSidebar params={params} />
    </Suspense>
  );
}

function WorkspaceSidebar({ params }: Props) {
  return <Menu workspaceId={use(params).workspaceId} />;
}

/** Without a workspace yet, its names are not links. */
export function Menu({ workspaceId }: { workspaceId?: string }) {
  const t = useTranslations();
  const home = workspaceId && `/w/${workspaceId}`;
  return (
    <div className={styles.sidebar}>
      <nav aria-label={t('workspace.nav')} className={styles.nav}>
        <Item home={home} to="">
          <SectionIcon name="home" />
          {t('workspace.home')}
        </Item>
        <Item home={home} to="/search">
          <Icon name="search" size={16} />
          {t('search.title')}
        </Item>
        <Item home={home} to="/briefs">
          <SectionIcon name="brief" />
          {t('briefs.title')}
        </Item>
        <Item home={home} to="/creatives">
          <SectionIcon name="creative" />
          {t('creatives.title')}
        </Item>
        <Item home={home} to="/activity">
          <Icon name="activity" size={16} />
          {t('activity.title')}
        </Item>
        <Item home={home} to="/notifications">
          <UnreadDot known={!!home}>
            <Icon name="bell" size={16} />
          </UnreadDot>
          {t('notifications.title')}
          {home && <UnreadText />}
        </Item>
        <Item home={home} to="/settings/profile" section="/settings">
          <Icon name="settings" size={16} />
          {t('settings.title')}
        </Item>
        <hr className={styles.line} />
        <div className={styles.heading}>
          <h2 id="sidebar-projects" className={styles.title}>
            {t('workspace.projects')}
          </h2>
          {workspaceId && (
            <Suspense>
              <AddProject workspaceId={workspaceId} />
            </Suspense>
          )}
        </div>
        {workspaceId ? (
          <Suspense fallback={<ProjectsLoading />}>
            <Projects workspaceId={workspaceId} />
          </Suspense>
        ) : (
          <ProjectsLoading />
        )}
      </nav>
      {workspaceId ? (
        <Suspense fallback={<AccountLoading />}>
          <AccountMenu workspaceId={workspaceId} />
        </Suspense>
      ) : (
        <AccountLoading />
      )}
    </div>
  );
}

function Item({
  home,
  to,
  section,
  children,
}: {
  home?: string;
  to: string;
  section?: string;
  children: ReactNode;
}) {
  if (!home) return <span className={styles.link}>{children}</span>;
  return (
    <NavLink
      href={`${home}${to}`}
      section={section && `${home}${section}`}
      className={styles.link}
    >
      {children}
    </NavLink>
  );
}

async function AddProject({ workspaceId }: { workspaceId: string }) {
  const { workspace } = await getWorkspace(workspaceId);
  if (workspace.role === 'viewer') return null;
  const { newProject, cover } = await getMessages();
  return (
    <NextIntlClientProvider messages={{ newProject, cover }}>
      <NewProject
        workspaceId={workspaceId}
        label={newProject.title}
        className={styles.add}
      >
        <Icon name="plus" size={14} />
      </NewProject>
    </NextIntlClientProvider>
  );
}

async function Projects({ workspaceId }: { workspaceId: string }) {
  const projects = await getProjects(workspaceId);
  return (
    <ul aria-labelledby="sidebar-projects" className={styles.projects}>
      {projects.map(({ id, name, cover, pieces }) => (
        <li key={id}>
          <NavLink
            href={`/w/${workspaceId}/projects/${id}`}
            inList
            className={styles.link}
          >
            <span className={styles.cover}>
              <Cover cover={cover} />
            </span>
            <span className={styles.name}>{name}</span>
            <span className={styles.count}>{countPieces(pieces)}</span>
          </NavLink>
        </li>
      ))}
    </ul>
  );
}
