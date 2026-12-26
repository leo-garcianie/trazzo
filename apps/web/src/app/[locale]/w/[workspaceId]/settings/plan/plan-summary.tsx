import type { WorkspacePlan } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useDueDate } from '@/projects/use-due-date';
import styles from '../settings.module.css';
import planStyles from './plan.module.css';

export function PlanSummary({
  plan: { plan, status, seats, renewsOn, ending },
  today,
}: {
  plan: WorkspacePlan;
  today: string;
}) {
  const t = useTranslations('plan');
  const date = useDueDate(today)(renewsOn);
  return (
    <>
      <h2 id="plan" className={styles.heading}>
        {t('current', { plan: t(`names.${plan}`) })}
      </h2>
      {plan === 'team' && (
        <p className={styles.text}>
          {t('price', { count: seats })}{' '}
          {t(ending ? 'endsOn' : 'renewsOn', { date })}
        </p>
      )}
      {status === 'past_due' && (
        <p className={planStyles.warning}>{t('pastDue')}</p>
      )}
      {plan === 'free' && (
        <table className={planStyles.compare}>
          <thead>
            <tr>
              <td />
              <th scope="col">{t('names.free')}</th>
              <th scope="col">{t('names.team')}</th>
            </tr>
          </thead>
          <tbody>
            {(['cost', 'people', 'projects', 'credits'] as const).map((row) => (
              <tr key={row}>
                <th scope="row">{t(`compare.${row}.name`)}</th>
                <td>{t(`compare.${row}.free`)}</td>
                <td>{t(`compare.${row}.team`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
