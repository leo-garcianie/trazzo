import type { CreditEntry } from '@trazzo/contracts';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { formatNumber } from '@/i18n/numbers';
import { getCreditEntries } from '@/server/api';
import styles from '../settings.module.css';
import planStyles from './plan.module.css';

/** All of the month add up to the credits left. */
export async function CreditEntries({
  workspaceId,
  timezone,
  cursor,
}: {
  workspaceId: string;
  timezone: string;
  cursor?: string;
}) {
  const { items, nextCursor } = await getCreditEntries(workspaceId, cursor);
  const t = await getTranslations('plan');
  const format = await getFormatter();
  const locale = await getLocale();
  const what = ({ kind, request }: CreditEntry) => {
    if (kind === 'grant' || !request) return t('entries.grant');
    const name = t(`entries.${request.kind}`);
    return kind === 'refund' ? t('entries.refund', { name }) : name;
  };
  return (
    <section aria-labelledby="entries" className={styles.section}>
      <h2 id="entries" className={styles.heading}>
        {t('entries.title')}
      </h2>
      <ul className={planStyles.entries}>
        {items.map((entry) => (
          <li key={entry.id}>
            <span className={planStyles.what}>
              <span className={planStyles.name}>{what(entry)}</span>
              <span className={planStyles.facts}>
                <span>
                  {format.dateTime(new Date(entry.createdAt), {
                    day: 'numeric',
                    month: 'short',
                    timeZone: timezone,
                  })}
                </span>
                {entry.request && <span>{entry.request.person.fullName}</span>}
                {entry.request?.project && (
                  <span>{entry.request.project.name}</span>
                )}
              </span>
            </span>
            <span className={planStyles.amount}>
              {formatNumber(locale, entry.amount, {
                signDisplay: 'exceptZero',
              })}
            </span>
          </li>
        ))}
      </ul>
      {nextCursor && (
        <Link
          href={{
            pathname: `/w/${workspaceId}/settings/plan`,
            query: { cursor: nextCursor },
          }}
          className={planStyles.more}
        >
          {t('entries.older')}
        </Link>
      )}
    </section>
  );
}
