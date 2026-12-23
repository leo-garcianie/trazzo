import { plainText, type SharedPieceDetail } from '@trazzo/contracts';
import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { Chip } from '@/components/chip/chip';
import { DocumentView } from '@/components/document-view/document-view';
import { FilePreview } from '@/components/file-preview/file-preview';
import { Icon } from '@/components/icon/icon';
import { ASSET_TONES, PIECE_TONES } from '@/projects/piece-status';
import { CommentableText } from '@/review/commentable-text';
import { Comments } from '@/review/comments';
import { Decisions } from '@/review/decisions';
import { ReviewActions } from '@/review/review-actions';
import review from '@/review/review.module.css';
import { TargetProvider } from '@/review/target';
import { commentNotes } from '@/review/threads';
import { getSharedPiece, getSharedProject } from '@/server/shared-api';
import styles from './page.module.css';

type Props = PageProps<'/[locale]/r/[shareToken]/pieces/[pieceId]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shareToken, pieceId } = await params;
  return { title: (await getSharedPiece(shareToken, pieceId)).piece.title };
}

export default async function ClientPiecePage({ params }: Props) {
  const { shareToken, pieceId } = await params;
  const [project, detail] = await Promise.all([
    getSharedProject(shareToken),
    getSharedPiece(shareToken, pieceId),
  ]);
  const { piece, document, assets, threads, reviews } = detail;
  const t = await getTranslations('piece');
  const href = `/r/${shareToken}/pieces/${pieceId}`;
  const canComment = !project.archived;
  const canReview = canComment && piece.status === 'in_review';
  const versions = assets.flatMap(({ id: assetId, name, versions }) =>
    versions.map(({ id }) => ({
      id,
      name,
      href: `${href}/assets/${assetId}?version=${id}`,
    })),
  );
  return (
    <main className={styles.page}>
      <Link href={`/r/${shareToken}`} className={styles.back}>
        <Icon name="back" />
        {project.name}
      </Link>
      <header className={styles.header}>
        <h1 className={styles.title}>{piece.title}</h1>
        <Chip tone={PIECE_TONES[piece.status]}>
          {t(`status.${piece.status}`)}
        </Chip>
      </header>
      {piece.summary && <p className={styles.summary}>{piece.summary}</p>}
      <TargetProvider>
        <div className={styles.body}>
          <div className={styles.work}>
            {document ? (
              <Text
                files={`/r/${shareToken}/files`}
                pieceId={pieceId}
                document={document}
                threads={threads}
                canComment={canComment}
                canReview={canReview}
              />
            ) : (
              <Files
                pieceId={pieceId}
                assets={assets}
                href={href}
                shareToken={shareToken}
                canReview={canReview}
              />
            )}
            <Decisions
              reviews={reviews}
              names={Object.fromEntries(
                versions.map(({ id, name }) => [id, name]),
              )}
            />
          </div>
          <Comments
            pieceId={pieceId}
            threads={threads}
            files={Object.fromEntries(
              versions.map(({ id, ...file }) => [id, file]),
            )}
            me={null}
            canComment={canComment}
            canResolve={false}
          />
        </div>
      </TargetProvider>
    </main>
  );
}

function Text({
  pieceId,
  document: { content, revision },
  threads,
  canComment,
  canReview,
  files,
}: {
  pieceId: string;
  files: string;
  document: NonNullable<SharedPieceDetail['document']>;
  threads: SharedPieceDetail['threads'];
  canComment: boolean;
  canReview: boolean;
}) {
  const t = useTranslations('review');
  const view = (
    <DocumentView
      content={content}
      notes={commentNotes(threads)}
      files={files}
    />
  );
  return (
    <section aria-labelledby="piece-content" className={review.section}>
      <h2 id="piece-content" className="visually-hidden">
        {t('text')}
      </h2>
      <div className={review.text}>
        {canComment ? (
          <CommentableText plain={plainText(content)}>{view}</CommentableText>
        ) : (
          view
        )}
      </div>
      <ReviewActions
        pieceId={pieceId}
        subject={{ documentRevision: revision }}
        canReview={canReview}
        clientCloses={false}
      />
    </section>
  );
}

function Files({
  pieceId,
  assets,
  href,
  shareToken,
  canReview,
}: {
  pieceId: string;
  assets: SharedPieceDetail['assets'];
  href: string;
  shareToken: string;
  canReview: boolean;
}) {
  const t = useTranslations('review');
  return (
    <section aria-labelledby="piece-content" className={review.section}>
      <h2 id="piece-content" className={review.heading}>
        {t('files')}
      </h2>
      <ul className={review.files}>
        {assets.map(({ id, name, format, status, versions: [version] }) => (
          <li key={id} className={review.file}>
            <Link href={`${href}/assets/${id}`} aria-label={t('see', { name })}>
              <FilePreview file={version.file} share={shareToken} whole />
            </Link>
            <div className={review.about}>
              <h3 className={review.name}>{name}</h3>
              <Chip tone={ASSET_TONES[status]}>{t(`status.${status}`)}</Chip>
            </div>
            {format && <p className={review.facts}>{format}</p>}
            <ReviewActions
              pieceId={pieceId}
              name={name}
              subject={{ assetVersionId: version.id }}
              canReview={canReview && status === 'pending'}
              clientCloses={false}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
