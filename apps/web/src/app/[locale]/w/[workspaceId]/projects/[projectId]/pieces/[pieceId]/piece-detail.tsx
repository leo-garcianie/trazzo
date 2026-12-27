'use client';

import {
  assetSchema,
  documentSchema,
  PIECE_MOVES,
  pieceSchema,
  threadSchema,
  type Asset,
  type Document,
  type Member,
  type Piece,
  type Thread,
} from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Avatar } from '@/components/avatar/avatar';
import { Button } from '@/components/button/button';
import { Chip } from '@/components/chip/chip';
import { SectionIcon } from '@/components/section-icon/section-icon';
import { PIECE_TONES } from '@/projects/piece-status';
import { useDueDate } from '@/projects/use-due-date';
import { useMoney } from '@/projects/use-money';
import { LastChange } from '../../_pieces/last-change';
import { useChanges } from '../../_pieces/use-changes';
import { useLiveProject } from '../../_pieces/use-live-project';
import { WritingContext } from './_editor/writing';
import { DeletedPiece } from './deleted-piece';
import { ManagePiece } from './manage-piece';
import styles from './page.module.css';

type Props = {
  piece: Piece;
  members: Member[];
  /** YYYY-MM-DD, where the person is. */
  today: string;
  canEdit: boolean;
  threads: Thread[];
  /** Only a text or a brief has one. The others have assets. */
  document: Document | null;
  assets: Asset[];
  /** What it has inside, and what people say about it. */
  children: ReactNode;
};

export function PieceDetail(props: Props) {
  // The API no longer gives a deleted piece: only this page can undo it.
  const [deleted, setDeleted] = useState(false);
  if (deleted)
    return (
      <DeletedPiece piece={props.piece} onRestored={() => setDeleted(false)} />
    );
  return <Detail {...props} onDeleted={() => setDeleted(true)} />;
}

function Detail({
  piece: saved,
  members,
  today,
  canEdit,
  threads,
  document,
  assets,
  children,
  onDeleted,
}: Props & { onDeleted: () => void }) {
  const t = useTranslations();
  const { pieces, move, outcome } = useChanges([saved]);
  const [piece] = pieces;
  const { id, kind, title, summary, status } = piece;
  const writing = useRef(false);
  const setWriting = useCallback((now: boolean) => {
    writing.current = now;
  }, []);
  useLiveProject(
    piece.projectId,
    {
      'piece.changed': (change) =>
        change.id === id && Number(change.revision) > piece.revision,
      'document.changed': (change) => change.id === id && !writing.current,
      'thread.changed': ({ pieceId }) => pieceId === id,
    },
    [
      { path: `/pieces/${id}`, schema: pieceSchema, data: saved },
      {
        path: `/pieces/${id}/threads`,
        schema: threadSchema.array(),
        data: threads,
      },
      document
        ? {
            path: `/pieces/${id}/document`,
            schema: documentSchema,
            data: document,
          }
        : {
            path: `/pieces/${id}/assets`,
            schema: assetSchema.array(),
            data: assets,
          },
    ],
  );
  // Approving is below, next to what is approved.
  const inReview = status === 'in_review';
  const moves = PIECE_MOVES[status].filter(
    (to) => !(inReview && to === 'approved'),
  );
  return (
    <article className={styles.piece}>
      <header className={styles.header}>
        <div className={styles.titles}>
          <div className={styles.labels}>
            <span className={styles.kind}>
              <SectionIcon name={kind} />
              {t(`piece.kind.${kind}`)}
            </span>
            <Chip tone={PIECE_TONES[status]}>
              {t(`piece.status.${status}`)}
            </Chip>
          </div>
          <h1 className={styles.title}>{title}</h1>
        </div>
        {canEdit && (
          <div className={styles.menu}>
            <ManagePiece
              piece={piece}
              members={members}
              onDeleted={onDeleted}
            />
          </div>
        )}
      </header>
      {canEdit && (
        <div className={styles.moves}>
          {moves.map((to, index) => (
            <Button
              // The same button for the next state, so it keeps the focus.
              key={index}
              variant={index === 0 && !inReview ? 'primary' : 'secondary'}
              onClick={() => move(piece, to, null)}
            >
              {t('board.moveTo', { status: t(`piece.status.${to}`) })}
            </Button>
          ))}
        </div>
      )}
      <LastChange outcome={outcome} />
      <Facts piece={piece} today={today} />
      {summary ? (
        <p className={styles.summary}>{summary}</p>
      ) : (
        <p className={styles.none}>{t('piece.noSummary')}</p>
      )}
      <WritingContext value={setWriting}>{children}</WritingContext>
    </article>
  );
}

function Facts({
  piece: { assignee, startsOn, dueOn, cost },
  today,
}: {
  piece: Piece;
  today: string;
}) {
  const t = useTranslations('piece');
  const dueDate = useDueDate(today);
  const money = useMoney();
  const none = (text: string) => <span className={styles.none}>{text}</span>;
  return (
    <dl className={styles.facts}>
      <div>
        <dt>{t('fields.assignee')}</dt>
        <dd>
          {assignee ? (
            <span className={styles.person}>
              <Avatar id={assignee.id} name={assignee.fullName} size="small" />
              {assignee.fullName}
            </span>
          ) : (
            none(t('unassigned'))
          )}
        </dd>
      </div>
      <div>
        <dt>{t('fields.starts')}</dt>
        <dd>{startsOn ? dueDate(startsOn) : none(t('noDates'))}</dd>
      </div>
      <div>
        <dt>{t('fields.due')}</dt>
        <dd>{dueOn ? dueDate(dueOn) : none(t('noDates'))}</dd>
      </div>
      {cost !== undefined && (
        <div>
          <dt>{t('fields.cost')}</dt>
          <dd>{cost ? money(cost) : none(t('noCost'))}</dd>
        </div>
      )}
    </dl>
  );
}
