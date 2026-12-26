import { plainText, type DocumentVersionDetail } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { DocumentView } from '@/components/document-view/document-view';
import { useMoment } from '@/projects/use-moment';
import { compare } from './compare';
import styles from './versions.module.css';

/** A version, and what changed since the one before. */
export function VersionText({
  version: { number, createdAt, content },
  before,
  timezone,
  children,
}: {
  version: DocumentVersionDetail;
  before?: DocumentVersionDetail;
  timezone: string;
  /** What can be done with it. */
  children: ReactNode;
}) {
  const t = useTranslations('versions');
  const moment = useMoment(timezone);
  const notes = before
    ? compare(plainText(before.content), plainText(content))
    : [];
  return (
    <article aria-labelledby="version" className={styles.text}>
      <header className={styles.header}>
        <div>
          <h2 id="version" className={styles.heading}>
            {t('versionOf', { number, date: moment(createdAt) })}
          </h2>
          <p className={styles.muted}>
            {!before
              ? t('first')
              : t(notes.length > 0 ? 'compared' : 'sameText', {
                  number: before.number,
                })}
          </p>
        </div>
        {children}
      </header>
      <div className={styles.content}>
        <DocumentView content={content} notes={notes} />
        {notes.length > 0 && (
          <p className={styles.legend}>
            <ins>{t('added')}</ins> <del>{t('removed')}</del>
          </p>
        )}
      </div>
    </article>
  );
}
