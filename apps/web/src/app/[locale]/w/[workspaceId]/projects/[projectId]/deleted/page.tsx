import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { goneOn } from '@/projects/days';
import { dayIn, todayIn } from '@/projects/project-status';
import { getDeletedPieces, getProject, getWorkspace } from '@/server/api';
import { Empty, ListPage } from '../../../_shell/list-page';
import { DeletedList } from './deleted-list';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('deletedPieces');
  return { title: t('title') };
}

/** To find a piece again after leaving the page where it was deleted. */
export default async function DeletedPiecesPage({
  params,
}: PageProps<'/[locale]/w/[workspaceId]/projects/[projectId]/deleted'>) {
  const { workspaceId, projectId } = await params;
  const [{ profile, workspace }, project] = await Promise.all([
    getWorkspace(workspaceId),
    getProject(projectId),
  ]);
  const canEdit = workspace.role !== 'viewer' && project.state === 'active';
  if (project.workspaceId !== workspaceId || !canEdit) notFound();
  const pieces = await getDeletedPieces(projectId);
  const t = await getTranslations('deletedPieces');
  const { deletedPieces } = await getMessages();
  return (
    <ListPage
      title={t('title')}
      intro={
        <Link href={`/w/${workspaceId}/projects/${projectId}`}>
          {project.name}
        </Link>
      }
    >
      {pieces.length === 0 ? (
        <Empty>{t('empty')}</Empty>
      ) : (
        <NextIntlClientProvider messages={{ deletedPieces }}>
          <DeletedList
            today={todayIn(profile.timezone)}
            pieces={pieces.map(({ id, title, deletedAt }) => ({
              id,
              title,
              goneOn: goneOn(dayIn(profile.timezone, new Date(deletedAt))),
            }))}
          />
        </NextIntlClientProvider>
      )}
    </ListPage>
  );
}
