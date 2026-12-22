import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import type { Project } from '@trazzo/contracts';
import { notFound } from 'next/navigation';
import { Cover } from '@/components/cover/cover';
import { ProjectChip } from '@/projects/project-chip';
import { countPieces, todayIn } from '@/projects/project-status';
import { useDueDate } from '@/projects/use-due-date';
import { getProject, getWorkspace } from '@/server/api';
import styles from './page.module.css';

type Props = PageProps<'/[locale]/w/[workspaceId]/projects/[projectId]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await getProject((await params).projectId);
  return { title: name };
}

export default async function ProjectPage({ params }: Props) {
  const { workspaceId, projectId } = await params;
  const [{ profile }, project] = await Promise.all([
    getWorkspace(workspaceId),
    getProject(projectId),
  ]);
  if (project.workspaceId !== workspaceId) notFound();
  return <ProjectHeader project={project} today={todayIn(profile.timezone)} />;
}

function ProjectHeader({
  project,
  today,
}: {
  project: Project;
  today: string;
}) {
  const t = useTranslations('project');
  const dueDate = useDueDate(today);
  const { name, cover, dueOn, pieces } = project;
  return (
    <header className={styles.header}>
      <span className={styles.cover}>
        <Cover cover={cover} />
      </span>
      <div className={styles.text}>
        <h1 className={styles.name}>{name}</h1>
        <p className={styles.facts}>
          <span>{t('pieces', { count: countPieces(pieces) })}</span>
          <span>{dueOn ? t('due', { date: dueDate(dueOn) }) : t('noDue')}</span>
          <ProjectChip project={project} today={today} />
        </p>
      </div>
    </header>
  );
}
