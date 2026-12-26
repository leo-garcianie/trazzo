import type { Piece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Avatar } from '@/components/avatar/avatar';
import { Chip } from '@/components/chip/chip';
import { Icon } from '@/components/icon/icon';
import { SectionIcon } from '@/components/section-icon/section-icon';
import { PIECE_TONES } from '@/projects/piece-status';
import { useDueDate } from '@/projects/use-due-date';
import { useMoney } from '@/projects/use-money';
import { sortPieces, type Sort } from './order';
import { PieceLink } from './piece-link';
import styles from './list.module.css';

const COLUMNS = ['title', 'kind', 'status', 'assignee', 'due', 'cost'] as const;

export function List({ pieces, today }: { pieces: Piece[]; today: string }) {
  const t = useTranslations();
  const dueDate = useDueDate(today);
  const money = useMoney();
  const [sort, setSort] = useState<Sort>({ by: 'due', down: false });
  // The API does not send amounts to whoever cannot see them.
  const columns = COLUMNS.filter(
    (column) =>
      column !== 'cost' || pieces.some(({ cost }) => cost !== undefined),
  );
  return (
    <div className={styles.box}>
      <table className={styles.table}>
        <thead>
          <tr>
            {columns.map((column) => {
              const sorted = sort.by === column;
              const direction = sort.down ? 'descending' : 'ascending';
              return (
                <th
                  key={column}
                  scope="col"
                  aria-sort={sorted ? direction : undefined}
                  className={styles[column]}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setSort({ by: column, down: sorted && !sort.down })
                    }
                    className={styles.sort}
                  >
                    {t(`piece.fields.${column}`)}
                    {sorted && (
                      <Icon name={sort.down ? 'down' : 'up'} size={12} />
                    )}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sortPieces(pieces, sort).map((piece) => (
            <tr key={piece.id}>
              <th scope="row">
                <span className={styles.name}>
                  <SectionIcon name={piece.kind} />
                  <PieceLink piece={piece} />
                </span>
              </th>
              <td>{t(`piece.kind.${piece.kind}`)}</td>
              <td>
                <Chip tone={PIECE_TONES[piece.status]}>
                  {t(`piece.status.${piece.status}`)}
                </Chip>
              </td>
              <td>
                {piece.assignee ? (
                  <span className={styles.person}>
                    <Avatar
                      id={piece.assignee.id}
                      name={piece.assignee.fullName}
                      size="small"
                    />
                    {piece.assignee.fullName}
                  </span>
                ) : (
                  <span className={styles.none}>{t('piece.unassigned')}</span>
                )}
              </td>
              <td>
                {piece.dueOn ? (
                  dueDate(piece.dueOn)
                ) : (
                  <span className={styles.none}>{t('piece.noDates')}</span>
                )}
              </td>
              {piece.cost !== undefined && (
                <td className={styles.cost}>
                  {piece.cost ? (
                    money(piece.cost)
                  ) : (
                    <span className={styles.none}>{t('piece.noCost')}</span>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {pieces.length === 0 && <p className={styles.empty}>{t('board.none')}</p>}
    </div>
  );
}
