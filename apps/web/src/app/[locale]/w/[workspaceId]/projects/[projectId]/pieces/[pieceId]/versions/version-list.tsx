import type { DocumentVersion } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { ListLink } from '@/components/list-link/list-link';
import { useMoment } from '@/projects/use-moment';
import styles from './versions.module.css';

/** All of them, the last one first. */
export function VersionList({
  versions,
  chosen,
  isUpToDate,
  href,
  timezone,
}: {
  versions: DocumentVersion[];
  chosen: string;
  /** If the last one is what the piece says now. */
  isUpToDate: boolean;
  href: string;
  timezone: string;
}) {
  const t = useTranslations('versions');
  const moment = useMoment(timezone);
  return (
    <nav aria-labelledby="versions" className={styles.versions}>
      <h2 id="versions" className={styles.heading}>
        {t('list')}
      </h2>
      {!isUpToDate && <p className={styles.muted}>{t('unfinished')}</p>}
      <ol className={styles.list}>
        {versions.map(({ id, number, createdBy, createdAt, restoredFrom }) => (
          <li key={id}>
            <ListLink
              href={`${href}?version=${id}`}
              aria-current={id === chosen ? 'true' : undefined}
              scroll={false}
              className={styles.version}
            >
              <strong>
                {t(
                  isUpToDate && number === versions[0].number
                    ? 'current'
                    : 'version',
                  { number },
                )}
              </strong>
              <span>
                {t('by', {
                  name: createdBy.fullName,
                  date: moment(createdAt),
                })}
              </span>
              {restoredFrom && (
                <span>{t('restoredFrom', { number: restoredFrom })}</span>
              )}
            </ListLink>
          </li>
        ))}
      </ol>
    </nav>
  );
}
