import {
  plainText,
  type Asset,
  type Document,
  type PieceStatus,
  type Project,
} from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { Chip } from '@/components/chip/chip';
import { DocumentView } from '@/components/document-view/document-view';
import { FilePreview } from '@/components/file-preview/file-preview';
import { ASSET_TONES } from '@/projects/piece-status';
import { TextSection } from '../_editor/text-section';
import { ReviewActions } from './review-actions';
import styles from './review.module.css';

type Props = {
  pieceId: string;
  /** Someone who can decide, on a piece that is waiting for it. */
  canReview: boolean;
  clientCloses: Project['requiresClientApproval'];
};

/** The text of a piece, and what to do with it. */
export function TextContent({
  document,
  status,
  canWrite,
  me,
  timezone,
  ...review
}: Props & {
  document: Document;
  status: PieceStatus;
  canWrite: boolean;
  me: string;
  timezone: string;
}) {
  const t = useTranslations('review');
  const { content, revision, editing } = document;
  return (
    <section aria-labelledby="piece-content" className={styles.section}>
      <h2 id="piece-content" className={styles.heading}>
        {t('text')}
      </h2>
      <TextSection
        pieceId={document.pieceId}
        status={status}
        writer={editing && editing.id !== me ? editing.fullName : null}
        canWrite={canWrite}
        timezone={timezone}
      >
        {plainText(content).trim() ? (
          <div className={styles.text}>
            <DocumentView content={content} />
          </div>
        ) : (
          <p className={styles.none}>{t('noText')}</p>
        )}
        <ReviewActions {...review} subject={{ documentRevision: revision }} />
      </TextSection>
    </section>
  );
}

/** The files of a piece: each one is decided on its own. */
export function FilesContent({
  assets,
  canReview,
  ...review
}: Props & { assets: Asset[] }) {
  const t = useTranslations('review');
  return (
    <section aria-labelledby="piece-content" className={styles.section}>
      <h2 id="piece-content" className={styles.heading}>
        {t('files')}
      </h2>
      {assets.length === 0 && <p className={styles.none}>{t('noFiles')}</p>}
      <ul className={styles.files}>
        {assets.map(({ id, name, format, status, versions: [version] }) => (
          <li key={id} className={styles.file}>
            <a
              href={`/files/${version.file.id}`}
              target="_blank"
              aria-label={t('open', { name })}
            >
              <FilePreview file={version.file} whole />
            </a>
            <div className={styles.about}>
              <h3 className={styles.name}>{name}</h3>
              <Chip tone={ASSET_TONES[status]}>{t(`status.${status}`)}</Chip>
            </div>
            <p className={styles.facts}>
              {format && <span>{format}</span>}
              <span>{t('version', { number: version.number })}</span>
            </p>
            <ReviewActions
              {...review}
              name={name}
              subject={{ assetVersionId: version.id }}
              canReview={canReview && status === 'pending'}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
