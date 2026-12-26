import type { Metadata } from 'next';
import { NextIntlClientProvider, useTranslations } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { Project } from '@trazzo/contracts';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/button/button';
import { Cover } from '@/components/cover/cover';
import { goneOn } from '@/projects/days';
import { countPieces, dayIn, todayIn } from '@/projects/project-status';
import { useDueDate } from '@/projects/use-due-date';
import {
  getBrandKits,
  getMembers,
  getPieces,
  getProject,
  getWorkspace,
} from '@/server/api';
import { ClosedNotice } from './_manage/closed-notice';
import { ProjectMenu } from './_manage/project-menu';
import { ProjectPieces } from './_pieces/project-pieces';
import { Share } from './_share/share';
import { Summary } from './summary';
import styles from './page.module.css';

type Props = PageProps<'/[locale]/w/[workspaceId]/projects/[projectId]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await getProject((await params).projectId);
  return { title: name };
}

export default async function ProjectPage({ params }: Props) {
  const { workspaceId, projectId } = await params;
  const [{ profile, workspace }, project, members, brandKits] =
    await Promise.all([
      getWorkspace(workspaceId),
      getProject(projectId),
      getMembers(workspaceId),
      getBrandKits(workspaceId),
    ]);
  if (project.workspaceId !== workspaceId) notFound();
  // The pieces of a deleted project cannot be seen until it is recovered.
  const pieces =
    project.state === 'deleted' ? null : await getPieces(projectId);
  const today = todayIn(profile.timezone);
  const isOwner = workspace.role === 'owner';
  const isEditor = workspace.role !== 'viewer';
  const canEdit = isEditor && project.state === 'active';
  const {
    board,
    timeline,
    piece,
    addPiece,
    project: texts,
    manageProject,
    cover,
    share,
  } = await getMessages();
  return (
    <div className={styles.page}>
      <NextIntlClientProvider messages={{ manageProject, cover, share }}>
        <ProjectHeader project={project}>
          {canEdit && (
            <div className={styles.actions}>
              <ButtonLink
                href={`/w/${workspaceId}/projects/${projectId}/chat`}
                variant="secondary"
              >
                {texts.ai}
              </ButtonLink>
              <Share
                project={{
                  id: projectId,
                  requiresClientApproval: project.requiresClientApproval,
                }}
              />
              <ProjectMenu
                project={project}
                members={members}
                brandKits={brandKits.map(({ id, name }) => ({ id, name }))}
                canDelete={isOwner}
              />
            </div>
          )}
        </ProjectHeader>
        {project.state !== 'active' && (
          <Closed
            project={project}
            timezone={profile.timezone}
            canRestore={project.state === 'archived' ? isEditor : isOwner}
          />
        )}
      </NextIntlClientProvider>
      {pieces && (
        <>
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
              canEdit={canEdit}
            />
          </NextIntlClientProvider>
        </>
      )}
    </div>
  );
}

function ProjectHeader({
  project: { name, cover, pieces },
  children,
}: {
  project: Project;
  children: ReactNode;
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
      {children}
    </header>
  );
}

function Closed({
  project: { id, deletedAt },
  timezone,
  canRestore,
}: {
  project: Project;
  timezone: string;
  canRestore: boolean;
}) {
  const t = useTranslations('closedProjects');
  const date = useDueDate(todayIn(timezone));
  return (
    <ClosedNotice
      projectId={id}
      canRestore={canRestore}
      text={
        deletedAt
          ? t('deleted', {
              date: date(goneOn(dayIn(timezone, new Date(deletedAt)))),
            })
          : t('archived')
      }
    />
  );
}
