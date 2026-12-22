import type { Piece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { Fragment, type DragEvent } from 'react';
import { Chip } from '@/components/chip/chip';
import { PIECE_TONES } from '@/projects/piece-status';
import type { Move } from './order';
import { PieceCard } from './piece-card';
import { PieceMenu } from './piece-menu';
import styles from './column.module.css';

/** Where the dragged piece would fall. */
export type Spot = Pick<Move, 'status' | 'afterId'>;

export function Column({
  status,
  pieces,
  today,
  open,
  dragged,
  spot,
  onSpot,
  onDrag,
  onMove,
}: {
  status: Piece['status'];
  pieces: Piece[];
  today: string;
  open: boolean;
  dragged?: Piece;
  spot?: Spot;
  onSpot: (spot?: Spot) => void;
  onDrag: (piece?: Piece) => void;
  /** Missing for whoever can only look. */
  onMove?: (
    piece: Piece,
    status: Piece['status'],
    afterId: string | null,
    focus?: boolean,
  ) => void;
}) {
  const t = useTranslations();
  const line = <div className={styles.line} aria-hidden="true" />;
  return (
    <section
      aria-labelledby={`column-${status}`}
      className={`${styles.column} ${open ? styles.open : ''}`}
      onDragOver={(event) => {
        if (!dragged) return;
        // It can be dropped here. If the API says no, it explains why.
        event.preventDefault();
        const afterId = pieceAbove(event, dragged.id);
        if (spot?.afterId !== afterId) onSpot({ status, afterId });
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          onSpot(undefined);
      }}
      onDrop={(event) => {
        event.preventDefault();
        if (!dragged) return;
        const afterId = pieceAbove(event, dragged.id);
        const index = pieces.indexOf(dragged);
        const same = index >= 0 && afterId === (pieces[index - 1]?.id ?? null);
        if (!same) onMove?.(dragged, status, afterId);
        onDrag(undefined);
      }}
    >
      <header className={styles.header}>
        <h2 id={`column-${status}`}>
          <Chip tone={PIECE_TONES[status]}>{t(`piece.status.${status}`)}</Chip>
        </h2>
        <span className={styles.count}>{pieces.length}</span>
      </header>
      {spot?.afterId === null && line}
      {pieces.map((piece, index) => (
        <Fragment key={piece.id}>
          <PieceCard
            piece={piece}
            today={today}
            dragged={dragged?.id === piece.id}
            onDrag={onMove && onDrag}
            menu={
              onMove && (
                <PieceMenu
                  piece={piece}
                  onStatus={(to) => onMove(piece, to, null, true)}
                  onUp={
                    index > 0
                      ? () =>
                          onMove(
                            piece,
                            status,
                            pieces[index - 2]?.id ?? null,
                            true,
                          )
                      : undefined
                  }
                  onDown={
                    index < pieces.length - 1
                      ? () => onMove(piece, status, pieces[index + 1].id, true)
                      : undefined
                  }
                />
              )
            }
          />
          {spot?.afterId === piece.id && line}
        </Fragment>
      ))}
      {pieces.length === 0 && <p className={styles.empty}>{t('board.none')}</p>}
    </section>
  );
}

/** The last card whose middle is over the pointer. */
function pieceAbove(event: DragEvent<HTMLElement>, draggedId: string) {
  const cards = event.currentTarget.querySelectorAll<HTMLElement>('article');
  let above: string | null = null;
  for (const card of cards) {
    const id = card.dataset.piece!;
    if (id === draggedId) continue;
    const { top, height } = card.getBoundingClientRect();
    if (event.clientY < top + height / 2) break;
    above = id;
  }
  return above;
}
