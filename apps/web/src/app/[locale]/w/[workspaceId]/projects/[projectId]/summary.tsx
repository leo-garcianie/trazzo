import type { Member, Piece, Project } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/avatar/avatar';
import { ProjectChip } from '@/projects/project-chip';
import { daysBetween } from '@/projects/days';
import { countPieces } from '@/projects/project-status';
import { useDueDate } from '@/projects/use-due-date';
import { useMoney } from '@/projects/use-money';
import styles from './summary.module.css';

export function Summary({
  project,
  pieces,
  members,
  today,
}: {
  project: Project;
  pieces: Piece[];
  members: Member[];
  today: string;
}) {
  const t = useTranslations('summary');
  const dueDate = useDueDate(today);
  const money = useMoney();
  const { dueOn, budget, lead } = project;
  const total = countPieces(project.pieces);
  const ready = project.pieces.approved + project.pieces.delivered;
  const days = dueOn ? daysBetween(today, dueOn) : 0;
  const assigned = pieces.reduce(
    (sum, { cost }) => sum + (cost?.amountMinor ?? 0),
    0,
  );
  return (
    <section aria-label={t('title')} className={styles.summary}>
      <div className={styles.block}>
        <div className={styles.row}>
          <h2 className={styles.label}>{t('due')}</h2>
          <ProjectChip project={project} today={today} />
        </div>
        <p className={styles.value}>{dueOn ? dueDate(dueOn) : t('noDue')}</p>
        <p className={styles.row}>
          {dueOn && (
            <span>
              {days < 0
                ? t('daysAgo', { count: -days })
                : t('daysLeft', { count: days })}
            </span>
          )}
          <span>{t('ready', { ready, total })}</span>
        </p>
      </div>
      {budget !== undefined && (
        <div className={styles.block}>
          <h2 className={styles.label}>{t('budget')}</h2>
          <p className={styles.value}>
            {budget ? money(budget) : t('noBudget')}
          </p>
          {budget && (
            <>
              <p>
                {t('assigned', {
                  amount: money({ ...budget, amountMinor: assigned }),
                })}
              </p>
              <div className={styles.bar} aria-hidden="true">
                <div
                  className={styles.used}
                  style={{ width: `${share(assigned, budget.amountMinor)}%` }}
                />
              </div>
            </>
          )}
        </div>
      )}
      <div className={styles.block}>
        <h2 className={styles.label}>{t('team')}</h2>
        <p className={styles.team}>
          {members.map(({ profileId, fullName }) => (
            <Avatar
              key={profileId}
              id={profileId}
              name={fullName}
              label={fullName}
            />
          ))}
        </p>
        {lead && <p>{t('lead', { name: lead.fullName })}</p>}
      </div>
    </section>
  );
}

const share = (part: number, whole: number) =>
  whole > 0 ? Math.min(100, (part / whole) * 100) : 0;
