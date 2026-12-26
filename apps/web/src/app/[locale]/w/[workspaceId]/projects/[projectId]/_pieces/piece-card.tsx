import type { Piece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Avatar } from '@/components/avatar/avatar';
import { SectionIcon } from '@/components/section-icon/section-icon';
import { useDueDate } from '@/projects/use-due-date';
import { useMoney } from '@/projects/use-money';
import { PieceLink } from './piece-link';
import styles from './piece-card.module.css';

export function PieceCard({
  piece,
  today,
  dragged,
  onDrag,
  menu,
}: {
  piece: Piece;
  today: string;
  dragged: boolean;
  /** Missing when it cannot be moved. */
  onDrag?: (piece?: Piece) => void;
  menu: ReactNode;
}) {
  const t = useTranslations('piece');
  const dueDate = useDueDate(today);
  const money = useMoney();
  const { id, kind, title, summary, dueOn, cost, assignee } = piece;
  return (
    <article
      data-piece={id}
      aria-labelledby={`title-${id}`}
      draggable={Boolean(onDrag)}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        // Firefox does not drag without it.
        event.dataTransfer.setData('text/plain', title);
        onDrag?.(piece);
      }}
      onDragEnd={() => onDrag?.(undefined)}
      className={`${styles.card} ${dragged ? styles.dragged : ''}`}
    >
      <div className={styles.top}>
        <span className={styles.kind}>
          <SectionIcon name={kind} size={14} />
          {t(`kind.${kind}`)}
        </span>
        {menu}
      </div>
      <h3 id={`title-${id}`} className={styles.title}>
        <PieceLink piece={piece} className={styles.link} />
      </h3>
      {summary && <p className={styles.summary}>{summary}</p>}
      {(dueOn || cost) && (
        <p className={styles.facts}>
          {dueOn && <span>{t('due', { date: dueDate(dueOn) })}</span>}
          {cost && <span>{money(cost)}</span>}
        </p>
      )}
      {assignee && (
        <p className={styles.assignee}>
          <Avatar id={assignee.id} name={assignee.fullName} size="small" />
          {assignee.fullName}
        </p>
      )}
    </article>
  );
}
