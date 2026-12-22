import type { Home } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { Chip } from '@/components/chip/chip';
import { SectionIcon } from '@/components/section-icon/section-icon';
import { useDueDate } from '@/projects/use-due-date';
import styles from './review-list.module.css';

export function ReviewList({
  items,
  today,
}: {
  items: Home['toReview'];
  today: string;
}) {
  const t = useTranslations();
  const dueDate = useDueDate(today);
  return (
    <ul className={styles.list}>
      {items.map(({ piece, project }) => (
        <li key={piece.id} className={styles.item}>
          <span className={styles.icon}>
            <SectionIcon name={piece.kind} size={18} />
          </span>
          <span className={styles.text}>
            <span className={styles.title}>{piece.title}</span>
            <span className={styles.facts}>
              <span>{project.name}</span>
              {piece.dueOn && (
                <span>{t('project.due', { date: dueDate(piece.dueOn) })}</span>
              )}
            </span>
          </span>
          <Chip tone="review">{t(`piece.status.${piece.status}`)}</Chip>
        </li>
      ))}
    </ul>
  );
}
