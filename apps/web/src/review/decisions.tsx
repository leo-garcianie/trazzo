'use client';

import type { Review } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/avatar/avatar';
import { useMoment } from '@/projects/use-moment';
import styles from './review.module.css';

/** Who decided what, the last one first. */
export function Decisions({
  reviews,
  names,
  timezone,
}: {
  reviews: Review[];
  /** The file of each version. */
  names: Record<string, string>;
  /** The one of the browser, for whoever has no account. */
  timezone?: string;
}) {
  const t = useTranslations('review');
  const moment = useMoment(timezone);
  if (reviews.length === 0) return null;
  return (
    <section aria-labelledby="decisions" className={styles.section}>
      <h2 id="decisions" className={styles.heading}>
        {t('decisions')}
      </h2>
      <ul className={styles.decisions}>
        {reviews.map((review) => {
          const { id, author, decision, assetVersionId, current } = review;
          const name = assetVersionId && names[assetVersionId];
          return (
            <li key={id} className={styles.decision}>
              <Avatar id={author.id} name={author.fullName} size="small" />
              <div>
                <p>
                  <strong>{author.fullName}</strong>{' '}
                  {name
                    ? t(`decidedOn.${decision}`, { name })
                    : t(`decided.${decision}`)}
                </p>
                <p className={styles.facts}>
                  <time dateTime={review.createdAt}>
                    {moment(review.createdAt)}
                  </time>
                  {!current && <span>{t('old')}</span>}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
