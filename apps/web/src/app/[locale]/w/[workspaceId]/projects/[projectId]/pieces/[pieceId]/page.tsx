import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icon/icon';
import { todayIn } from '@/projects/project-status';
import { getMembers, getPiece, getProject, getWorkspace } from '@/server/api';
import { PieceDetail } from './piece-detail';
import styles from './page.module.css';

type Props =
  PageProps<'/[locale]/w/[workspaceId]/projects/[projectId]/pieces/[pieceId]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title } = await getPiece((await params).pieceId);
  return { title };
}

export default async function PiecePage({ params }: Props) {
  const { workspaceId, projectId, pieceId } = await params;
  const [{ profile, workspace }, project, piece, members] = await Promise.all([
    getWorkspace(workspaceId),
    getProject(projectId),
    getPiece(pieceId),
    getMembers(workspaceId),
  ]);
  if (project.workspaceId !== workspaceId || piece.projectId !== projectId)
    notFound();
  const { board, piece: texts, managePiece } = await getMessages();
  return (
    <div className={styles.page}>
      <Link
        href={`/w/${workspaceId}/projects/${projectId}`}
        className={styles.project}
      >
        <Icon name="back" />
        {project.name}
      </Link>
      <NextIntlClientProvider messages={{ board, piece: texts, managePiece }}>
        <PieceDetail
          piece={piece}
          members={members}
          today={todayIn(profile.timezone)}
          canEdit={workspace.role !== 'viewer' && project.state === 'active'}
        />
      </NextIntlClientProvider>
    </div>
  );
}
