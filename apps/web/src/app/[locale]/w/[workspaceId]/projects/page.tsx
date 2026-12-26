import type { Project } from '@trazzo/contracts';
import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { ListLink } from '@/components/list-link/list-link';
import { Cover } from '@/components/cover/cover';
import { goneOn } from '@/projects/days';
import { dayIn, todayIn } from '@/projects/project-status';
import { useDueDate } from '@/projects/use-due-date';
import { getProjects, getWorkspace } from '@/server/api';
import { Empty, ListPage } from '../_shell/list-page';
import styles from './page.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('closedProjects');
  return { title: t('title') };
}

/** The ones that are not on the other screens, to find and recover them. */
export default async function ClosedProjectsPage({
  params,
}: PageProps<'/[locale]/w/[workspaceId]/projects'>) {
  const { workspaceId } = await params;
  const [{ profile }, archived, deleted] = await Promise.all([
    getWorkspace(workspaceId),
    getProjects(workspaceId, 'archived'),
    getProjects(workspaceId, 'deleted'),
  ]);
  const t = await getTranslations('closedProjects');
  const projects = [...archived, ...deleted];
  return (
    <ListPage title={t('title')} intro={t('intro')}>
      {projects.length === 0 ? (
        <Empty>{t('empty')}</Empty>
      ) : (
        <ul className={styles.list}>
          {projects.map((project) => (
            <Row
              key={project.id}
              project={project}
              timezone={profile.timezone}
            />
          ))}
        </ul>
      )}
    </ListPage>
  );
}

function Row({
  project: { id, workspaceId, name, cover, deletedAt },
  timezone,
}: {
  project: Project;
  timezone: string;
}) {
  const t = useTranslations('closedProjects');
  const date = useDueDate(todayIn(timezone));
  return (
    <li>
      <ListLink
        href={`/w/${workspaceId}/projects/${id}`}
        className={styles.row}
      >
        <span className={styles.cover}>
          <Cover cover={cover} />
        </span>
        <span>
          <span className={styles.name}>{name}</span>
          <span className={styles.state}>
            {deletedAt
              ? t('goneOn', {
                  date: date(goneOn(dayIn(timezone, new Date(deletedAt)))),
                })
              : t('isArchived')}
          </span>
        </span>
      </ListLink>
    </li>
  );
}
