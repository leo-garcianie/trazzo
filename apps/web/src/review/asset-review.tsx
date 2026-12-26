import type { Asset, Thread } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Comments } from './comments';
import type { Person } from './mentions';
import { PointableImage } from './pointable-image';
import { ReviewActions } from './review-actions';
import { TargetProvider } from './target';
import { isAlive } from './threads';
import styles from './asset.module.css';

/** A version of a file with what was said about it. */
export function AssetReview({
  pieceId,
  name,
  version: { id: versionId, file },
  src,
  preview,
  threads,
  people,
  me,
  timezone,
  canComment,
  canReview,
  canResolve,
  clientCloses,
}: {
  pieceId: string;
  name: string;
  version: Asset['versions'][number];
  /** Where the image is. */
  src: string;
  /** What to show if it is not an image. */
  preview: ReactNode;
  /** The ones of the piece. */
  threads: Thread[];
  people?: Person[];
  me: string | null;
  timezone?: string;
  canComment: boolean;
  canReview: boolean;
  canResolve: boolean;
  clientCloses: boolean;
}) {
  const t = useTranslations('asset');
  const about = threads.filter(
    ({ anchor }) =>
      anchor.type === 'point' && anchor.assetVersionId === versionId,
  );
  const pins = about
    .filter((thread) => isAlive(thread) && !thread.resolvedAt)
    .flatMap(({ id, anchor }, index) =>
      anchor.type === 'point'
        ? [{ id, number: index + 1, x: anchor.x, y: anchor.y }]
        : [],
    );
  return (
    // What they were pointing at was in another version.
    <TargetProvider key={versionId}>
      <div className={styles.body}>
        <div className={styles.work}>
          {file.mimeType.startsWith('image/') ? (
            <>
              <PointableImage
                name={name}
                file={file}
                src={src}
                versionId={versionId}
                pins={pins}
                canComment={canComment}
              />
              {canComment && (
                <p id="point-help" className={styles.muted}>
                  {t('help')}
                </p>
              )}
            </>
          ) : (
            preview
          )}
          <ReviewActions
            pieceId={pieceId}
            name={name}
            subject={{ assetVersionId: versionId }}
            canReview={canReview}
            clientCloses={clientCloses}
          />
        </div>
        <Comments
          pieceId={pieceId}
          threads={about}
          people={people}
          pins={Object.fromEntries(pins.map(({ id, number }) => [id, number]))}
          me={me}
          timezone={timezone}
          canComment={canComment}
          canResolve={canResolve}
        />
      </div>
    </TargetProvider>
  );
}
