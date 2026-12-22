import type { Metadata } from 'next';
import { NextIntlClientProvider, useTranslations } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { Project } from '@trazzo/contracts';
import { notFound } from 'next/navigation';
import { Cover } from '@/components/cover/cover';
import { countPieces, todayIn } from '@/projects/project-status';
import { getMembers, getPieces, getProject, getWorkspace } from '@/server/api';
import { ProjectPieces } from './_pieces/project-pieces';
import { Summary } from './summary';
import styles from './page.module.css';

type Props = PageProps<'/[locale]/w/[workspaceId]/projects/[projectId]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await getProject((await params).projectId);
  return { title: name };
}

export default async function ProjectPage({ params }: Props) {
  const { workspaceId, projectId } = await params;
  const [{ profile, workspace }, project, pieces, members] = await Promise.all([
    getWorkspace(workspaceId),
    getProject(projectId),
    getPieces(projectId),
    getMembers(workspaceId),
  ]);
  if (project.workspaceId !== workspaceId) notFound();
  const today = todayIn(profile.timezone);
  const {
    board,
    timeline,
    piece,
    addPiece,
    project: texts,
  } = await getMessages();
  return (
    <div className={styles.page}>
      <ProjectHeader project={project} />
      <Summary
        project={project}
        pieces={pieces}
        members={members}
        today={today}
      />
      <NextIntlClientProvider
        messages={{ board, timeline, piece, addPiece, project: texts }}
      >
        <ProjectPieces
          projectId={projectId}
          pieces={pieces}
          members={members}
          today={today}
          dueOn={project.dueOn}
          canEdit={workspace.role !== 'viewer' && project.state === 'active'}
        />
      </NextIntlClientProvider>
    </div>
  );
}

function ProjectHeader({
  project: { name, cover, pieces },
}: {
  project: Project;
}) {
  const t = useTranslations('project');
  return (
    <header className={styles.header}>
      <span className={styles.cover}>
        <Cover cover={cover} />
      </span>
      <div className={styles.text}>
        <h1 className={styles.name}>{name}</h1>
        <p className={styles.facts}>
          {t('pieces', { count: countPieces(pieces) })}
        </p>
      </div>
    </header>
  );
}
