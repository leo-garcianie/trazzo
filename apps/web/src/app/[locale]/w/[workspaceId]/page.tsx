import type { Home } from '@trazzo/contracts';
import type { Metadata } from 'next';
import { NextIntlClientProvider, useTranslations } from 'next-intl';
import {
  getFormatter,
  getLocale,
  getMessages,
  getTranslations,
} from 'next-intl/server';
import Link from 'next/link';
import { Suspense } from 'react';
import { FilePreview } from '@/components/file-preview/file-preview';
import { Icon } from '@/components/icon/icon';
import { isNearlyFull, megas } from '@/files/room';
import { formatNumber } from '@/i18n/numbers';
import { NewProject } from '@/projects/new-project/new-project';
import { ProjectCard } from '@/projects/project-card';
import { pieceHref } from '@/projects/piece-href';
import { PieceList } from '@/projects/piece-list';
import { useDueDate } from '@/projects/use-due-date';
import { todayIn } from '@/projects/project-status';
import { getHome, getUsage, getWorkspace } from '@/server/api';

import styles from './page.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('home');
  return { title: t('title') };
}

export default async function HomePage({
  params,
}: PageProps<'/[locale]/w/[workspaceId]'>) {
  const { workspaceId } = await params;
  const [{ profile, workspace }, { projects, toReview, files }] =
    await Promise.all([getWorkspace(workspaceId), getHome(workspaceId)]);
  const t = await getTranslations();
  const { newProject, cover } = await getMessages();
  const format = await getFormatter();
  const today = todayIn(profile.timezone);
  return (
    <div className={styles.home}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>
            {t('workspace.hello', { name: profile.fullName.split(' ')[0] })}
          </h1>
          <p className={styles.today}>
            <time dateTime={today}>
              {format.dateTime(new Date(today), {
                weekday: 'long',
                day: 'numeric',
                month: 'short',
              })}
            </time>
            <span>{t('home.toReview', { count: toReview.length })}</span>
          </p>
        </div>
        {workspace.role !== 'viewer' && (
          <NextIntlClientProvider messages={{ newProject, cover }}>
            <NewProject workspaceId={workspaceId}>
              <Icon name="plus" />
              {t('newProject.title')}
            </NewProject>
          </NextIntlClientProvider>
        )}
      </header>

      {workspace.role !== 'viewer' && (
        <Suspense>
          <RoomNotice workspaceId={workspaceId} />
        </Suspense>
      )}

      <section aria-labelledby="projects">
        <div className={styles.row}>
          <h2 id="projects" className={styles.heading}>
            {t('home.projects')}
          </h2>
          <Link href={`/w/${workspaceId}/projects`} className={styles.closed}>
            {t('closedProjects.title')}
          </Link>
        </div>
        {projects.length === 0 && (
          <p className={styles.empty}>{t('home.empty')}</p>
        )}
        <div className={styles.projects}>
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} today={today} />
          ))}
        </div>
      </section>

      <div className={styles.columns}>
        <section aria-labelledby="waiting">
          <h2 id="waiting" className={styles.heading}>
            {t('home.waiting')}
          </h2>
          {toReview.length > 0 ? (
            <ToReview
              workspaceId={workspaceId}
              items={toReview}
              today={today}
            />
          ) : (
            <p className={styles.empty}>{t('home.nothing')}</p>
          )}
        </section>
        {files.length > 0 && (
          <section aria-labelledby="files">
            <h2 id="files" className={styles.heading}>
              {t('home.files')}
            </h2>
            <ul className={styles.files}>
              {files.map(({ file, project }) => (
                <li key={file.id}>
                  <FilePreview file={file} />
                  <p className={styles.file}>{file.name}</p>
                  <p className={styles.where}>{project.name}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

/** Before there is no room for the next file. */
async function RoomNotice({ workspaceId }: { workspaceId: string }) {
  const { storage } = await getUsage(workspaceId);
  if (!isNearlyFull(storage)) return null;
  const t = await getTranslations('home');
  const locale = await getLocale();
  const left = Math.max(0, storage.limitBytes - storage.usedBytes);
  return (
    <p className={styles.notice}>
      {t('room', {
        left: formatNumber(locale, megas(left), { maximumFractionDigits: 1 }),
      })}
    </p>
  );
}

function ToReview({
  workspaceId,
  items,
  today,
}: {
  workspaceId: string;
  items: Home['toReview'];
  today: string;
}) {
  const t = useTranslations('project');
  const dueDate = useDueDate(today);
  return (
    <PieceList
      items={items.map(({ piece, project }) => ({
        piece,
        href: pieceHref(workspaceId, project.id, piece.id),
        project: project.name,
        fact: piece.dueOn && t('due', { date: dueDate(piece.dueOn) }),
      }))}
    />
  );
}
