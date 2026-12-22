import { pieceStatusSchema, type Piece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Column, type Spot } from './column';
import styles from './board.module.css';

const STATUSES = pieceStatusSchema.options;

export function Board({
  pieces,
  today,
  onMove,
}: {
  pieces: Piece[];
  today: string;
  /** Missing for whoever can only look. */
  onMove?: (
    piece: Piece,
    status: Piece['status'],
    afterId: string | null,
  ) => void;
}) {
  const t = useTranslations();
  // A phone only has room for one column.
  const [open, setOpen] = useState<Piece['status']>('draft');
  const [dragged, setDragged] = useState<Piece>();
  const [spot, setSpot] = useState<Spot>();

  // The card of a moved piece is a new one: the keyboard goes on from there.
  const moved = useRef<string>(undefined);
  useEffect(() => {
    if (!moved.current) return;
    document.getElementById(`piece-${moved.current}`)?.focus();
    moved.current = undefined;
  }, [pieces]);

  return (
    <>
      <div role="group" aria-label={t('board.columns')} className={styles.tabs}>
        {STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            aria-pressed={open === status}
            onClick={() => setOpen(status)}
            className={styles.tab}
          >
            {t(`piece.status.${status}`)}
            <span className={styles.count}>
              {pieces.filter((piece) => piece.status === status).length}
            </span>
          </button>
        ))}
      </div>
      <div className={styles.columns}>
        {STATUSES.map((status) => (
          <Column
            key={status}
            status={status}
            pieces={pieces.filter((piece) => piece.status === status)}
            today={today}
            open={open === status}
            dragged={dragged}
            spot={spot?.status === status ? spot : undefined}
            onSpot={setSpot}
            onDrag={(piece) => {
              setDragged(piece);
              setSpot(undefined);
            }}
            onMove={
              onMove
                ? (piece, to, afterId, focus) => {
                    if (focus) moved.current = piece.id;
                    onMove(piece, to, afterId);
                  }
                : undefined
            }
          />
        ))}
      </div>
    </>
  );
}
