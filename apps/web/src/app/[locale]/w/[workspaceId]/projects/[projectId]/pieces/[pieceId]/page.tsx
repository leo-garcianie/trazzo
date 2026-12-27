import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icon/icon';
import { pieceHref } from '@/projects/piece-href';
import { todayIn } from '@/projects/project-status';
import {
  getAssets,
  getDocument,
  getMembers,
  getPiece,
  getProject,
  getReviews,
  getThreads,
  getWorkspace,
} from '@/server/api';
import { TargetProvider } from '@/review/target';
import { Comments } from '@/review/comments';
import { FilesContent, TextContent } from './content';
import { Decisions } from '@/review/decisions';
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
  const [{ profile, workspace }, project, piece, members, reviews, threads] =
    await Promise.all([
      getWorkspace(workspaceId),
      getProject(projectId),
      getPiece(pieceId),
      getMembers(workspaceId),
      getReviews(pieceId),
      getThreads(pieceId),
    ]);
  if (project.workspaceId !== workspaceId || piece.projectId !== projectId)
    notFound();
  const isActive = project.state === 'active';
  const canEdit = workspace.role !== 'viewer' && isActive;
  const canWrite = canEdit && piece.status !== 'delivered';
  const review = {
    pieceId,
    canReview: canEdit && piece.status === 'in_review',
    clientCloses: project.requiresClientApproval,
  };
  const isText = piece.kind === 'copy' || piece.kind === 'brief';
  const [document, assets] = isText
    ? [await getDocument(pieceId), []]
    : [null, await getAssets(pieceId)];
  const files = Object.fromEntries(
    assets.flatMap(({ id: assetId, name, versions }) =>
      versions.map(({ id }) => [
        id,
        {
          name,
          href: `${pieceHref(workspaceId, projectId, pieceId)}/assets/${assetId}?version=${id}`,
        },
      ]),
    ),
  );
  const names = Object.fromEntries(
    assets.flatMap(({ name, versions }) =>
      versions.map(({ id }) => [id, name]),
    ),
  );
  const {
    board,
    piece: texts,
    managePiece,
    review: reviewTexts,
    comments,
    editor,
    uploads,
    rewrite,
    images,
    ai,
  } = await getMessages();
  return (
    <div className={styles.page}>
      <Link
        href={`/w/${workspaceId}/projects/${projectId}`}
        className={styles.project}
      >
        <Icon name="back" />
        {project.name}
      </Link>
      <NextIntlClientProvider
        messages={{
          board,
          piece: texts,
          managePiece,
          review: reviewTexts,
          comments,
          editor,
          uploads,
          rewrite,
          images,
          ai: { errors: ai.errors },
        }}
      >
        <PieceDetail
          piece={piece}
          members={members}
          today={todayIn(profile.timezone)}
          canEdit={canEdit}
          threads={threads}
          document={document}
          assets={assets}
        >
          <TargetProvider>
            <div className={styles.body}>
              <div className={styles.work}>
                {document ? (
                  <TextContent
                    {...review}
                    document={document}
                    place={{ workspaceId, projectId }}
                    status={piece.status}
                    canWrite={canWrite}
                    me={profile.id}
                    timezone={profile.timezone}
                    threads={threads}
                    canComment={isActive}
                    versionsHref={`${pieceHref(workspaceId, projectId, pieceId)}/versions`}
                  />
                ) : (
                  <FilesContent
                    {...review}
                    assets={assets}
                    piece={piece}
                    workspaceId={workspaceId}
                    canWrite={canWrite}
                    timezone={profile.timezone}
                  />
                )}
                <Decisions
                  reviews={reviews}
                  names={names}
                  timezone={profile.timezone}
                />
              </div>
              <Comments
                pieceId={pieceId}
                people={members}
                threads={threads}
                files={files}
                me={profile.id}
                timezone={profile.timezone}
                canComment={isActive}
                canResolve={canEdit}
              />
            </div>
          </TargetProvider>
        </PieceDetail>
      </NextIntlClientProvider>
    </div>
  );
}
