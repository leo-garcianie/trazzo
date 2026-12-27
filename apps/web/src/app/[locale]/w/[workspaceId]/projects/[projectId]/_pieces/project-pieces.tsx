'use client';

import { pieceSchema, type Member, type Piece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/icon/icon';
import { AddPiece } from './add-piece';
import { Board } from './board';
import { Filters, useAddress } from './filters';
import { List } from './list';
import { LastChange } from './last-change';
import { filterPieces } from './order';
import { Timeline } from './timeline';
import { useChanges } from './use-changes';
import { useLiveProject } from './use-live-project';
import styles from './project-pieces.module.css';

const VIEWS = ['board', 'list', 'timeline'] as const;

/** The same pieces and filters, seen in three ways. */
export function ProjectPieces({
  projectId,
  pieces: saved,
  members,
  today,
  dueOn,
  canEdit,
}: {
  projectId: string;
  pieces: Piece[];
  members: Member[];
  /** YYYY-MM-DD, where the person is. */
  today: string;
  /** When the whole project is due. */
  dueOn: string | null;
  canEdit: boolean;
}) {
  const t = useTranslations('board');
  const { pieces, move, setDates, outcome } = useChanges(saved);
  // Their own changes also come back, and are already on the screen.
  useLiveProject(
    projectId,
    {
      'piece.changed': ({ id, revision }) =>
        !pieces.some(
          (piece) => piece.id === id && piece.revision >= Number(revision),
        ),
    },
    [
      {
        path: `/projects/${projectId}/pieces`,
        schema: pieceSchema.array(),
        data: saved,
      },
    ],
  );
  const [address, setAddress] = useAddress();
  const view = VIEWS.find((view) => view === address.view) ?? 'board';
  const found = filterPieces(pieces, address);
  return (
    <section aria-label={t(`views.${view}`)} className={styles.pieces}>
      <div className={styles.tools}>
        <div role="group" aria-label={t('view')} className={styles.views}>
          {VIEWS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={view === option}
              onClick={() => setAddress('view', option)}
              className={styles.view}
            >
              <Icon name={option} />
              {t(`views.${option}`)}
            </button>
          ))}
        </div>
        <Filters filter={address} onChange={setAddress} members={members} />
        {canEdit && <AddPiece projectId={projectId} members={members} />}
      </div>
      <LastChange outcome={outcome} />
      {pieces.length === 0 && canEdit && (
        <p className={styles.first}>{t('first')}</p>
      )}
      {view === 'board' && (
        <Board
          pieces={found}
          today={today}
          onMove={canEdit ? move : undefined}
        />
      )}
      {view === 'list' && <List pieces={found} today={today} />}
      {view === 'timeline' && (
        <Timeline
          pieces={found}
          today={today}
          dueOn={dueOn}
          onDates={canEdit ? setDates : undefined}
        />
      )}
    </section>
  );
}
