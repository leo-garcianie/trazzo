import type { Usage } from '@trazzo/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { isNearlyFull, megas } from '@/files/room';
import { formatNumber } from '@/i18n/numbers';
import { useDueDate } from '@/projects/use-due-date';
import styles from '../settings.module.css';
import { Meter } from './meter';
import planStyles from './plan.module.css';

export function UsageMeters({
  usage: { credits, people, activeProjects, storage },
  today,
}: {
  usage: Usage;
  today: string;
}) {
  const t = useTranslations('plan');
  const locale = useLocale();
  const number = (value: number) =>
    formatNumber(locale, value, { maximumFractionDigits: 1 });
  const date = useDueDate(today)(credits.renewsOn);

  return (
    <section aria-labelledby="usage" className={styles.section}>
      <h2 id="usage" className={styles.heading}>
        {t('usage')}
      </h2>
      <ul className={planStyles.meters}>
        <Meter
          name={t('credits')}
          value={t('creditsLeft', {
            left: number(credits.left),
            granted: number(credits.granted),
          })}
          part={(credits.granted - credits.left) / credits.granted}
          note={t('creditsText', { date })}
        />
        <Meter
          name={t('people')}
          value={t('of', people)}
          part={people.used / people.limit}
        />
        <Meter
          name={t('projects')}
          value={
            activeProjects.limit === null
              ? t('noLimit', { used: activeProjects.used })
              : t('of', {
                  used: activeProjects.used,
                  limit: activeProjects.limit,
                })
          }
          part={
            activeProjects.limit && activeProjects.used / activeProjects.limit
          }
        />
        <Meter
          name={t('storage')}
          value={t('megas', {
            used: number(megas(storage.usedBytes)),
            limit: number(megas(storage.limitBytes)),
          })}
          part={storage.usedBytes / storage.limitBytes}
          note={isNearlyFull(storage) ? t('storageText') : undefined}
        />
      </ul>
    </section>
  );
}
