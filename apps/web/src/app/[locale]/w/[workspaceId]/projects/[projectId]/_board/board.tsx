'use client';

import { pieceStatusSchema, type Member, type Piece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { AddPiece } from './add-piece';
import { Column, type Spot } from './column';
import { Filters, useFilter } from './filters';
import { filterPieces } from './order';
import { useMoves } from './use-moves';
import styles from './board.module.css';

const STATUSES = pieceStatusSchema.options;
const ERRORS = [
  'piece.empty',
  'piece.invalid_move',
  'piece.client_approval_required',
  'piece.revision_conflict',
] as const;

export function Board({
  projectId,
  pieces: saved,
  members,
  today,
  canEdit,
}: {
  projectId: string;
  pieces: Piece[];
  members: Member[];
  /** YYYY-MM-DD, where the person is. */
  today: string;
  canEdit: boolean;
}) {
  const t = useTranslations();
  const { pieces, move, outcome } = useMoves(saved);
  const [filter, setFilter] = useFilter();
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

  const found = filterPieces(pieces, filter);
  const failure = ERRORS.find((code) => code === outcome?.error);
  const values = outcome && {
    title: outcome.piece.title,
    status: t(`piece.status.${outcome.status}`),
  };
  return (
    <section aria-label={t('board.title')} className={styles.board}>
      <div className={styles.tools}>
        <Filters filter={filter} onChange={setFilter} members={members} />
        {canEdit && <AddPiece projectId={projectId} members={members} />}
      </div>
      {values && outcome.error ? (
        <p role="alert" className={styles.error}>
          {failure
            ? t(
                `board.errors.${failure.replace('piece.', '') as 'empty'}`,
                values,
              )
            : t('board.errors.failed', values)}
        </p>
      ) : (
        <p role="status" className={styles.status}>
          {values && t('board.moved', values)}
        </p>
      )}
      {pieces.length === 0 && canEdit && (
        <p className={styles.first}>{t('board.first')}</p>
      )}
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
              {found.filter((piece) => piece.status === status).length}
            </span>
          </button>
        ))}
      </div>
      <div className={styles.columns}>
        {STATUSES.map((status) => (
          <Column
            key={status}
            status={status}
            pieces={found.filter((piece) => piece.status === status)}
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
              canEdit
                ? (piece, to, afterId, focus) => {
                    if (focus) moved.current = piece.id;
                    move(piece, to, afterId);
                  }
                : undefined
            }
          />
        ))}
      </div>
    </section>
  );
}
