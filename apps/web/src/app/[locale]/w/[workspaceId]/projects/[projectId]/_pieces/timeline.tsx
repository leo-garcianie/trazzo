import { pieceStatusSchema, type Piece } from '@trazzo/contracts';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Chip } from '@/components/chip/chip';
import { SectionIcon } from '@/components/section-icon/section-icon';
import { addDays } from '@/projects/days';
import { PIECE_TONES } from '@/projects/piece-status';
import { useDueDate } from '@/projects/use-due-date';
import { DatesDialog } from './dates-dialog';
import { sortPieces } from './order';
import { PieceLink } from './piece-link';
import { scaleOf, shiftDates } from './scale';
import styles from './timeline.module.css';

type Dates = Pick<Piece, 'startsOn' | 'dueOn'>;

export function Timeline({
  pieces,
  today,
  dueOn,
  onDates,
}: {
  pieces: Piece[];
  today: string;
  /** When the whole project is due. */
  dueOn: string | null;
  /** Missing for whoever can only look. */
  onDates?: (piece: Piece, dates: Dates) => void;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const dueDate = useDueDate(today);
  const scale = scaleOf(pieces, today, dueOn);
  const [editing, setEditing] = useState<Piece>();
  // In a phone it does not fit: it opens where today is.
  const todayLine = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const { offsetLeft, offsetParent } = todayLine.current!;
    const box = offsetParent!.parentElement!;
    box.scrollLeft = offsetLeft - box.clientWidth / 2;
  }, []);
  const line = (day: string) => ({
    left: `calc(var(--names) + (100% - var(--names)) * ${scale.at(day) / 100})`,
  });
  return (
    <>
      <div className={styles.box}>
        <div
          className={styles.chart}
          style={{
            minWidth: `calc(var(--names) + ${scale.weeks.length} * 3.25rem)`,
          }}
        >
          <div className={styles.weeks} aria-hidden="true">
            <span className={styles.name}>{t('piece.fields.title')}</span>
            {scale.weeks.map((week) => (
              <span key={week} className={styles.week}>
                {format.dateTime(new Date(week), {
                  day: 'numeric',
                  month: 'short',
                })}
              </span>
            ))}
          </div>
          <ul className={styles.rows}>
            {sortPieces(pieces, { by: 'due', down: false }).map((piece) => (
              <li key={piece.id} className={styles.row}>
                <span className={styles.name}>
                  <SectionIcon name={piece.kind} />
                  <PieceLink piece={piece} className={styles.title} />
                </span>
                <div className={styles.track}>
                  <Bar
                    piece={piece}
                    scale={scale}
                    dueDate={dueDate}
                    onOpen={onDates && (() => setEditing(piece))}
                    onShift={(days) =>
                      onDates?.(piece, shiftDates(piece, days))
                    }
                  />
                </div>
              </li>
            ))}
          </ul>
          <div
            ref={todayLine}
            className={styles.today}
            style={line(today)}
            aria-hidden="true"
          >
            <span>{t('timeline.today')}</span>
          </div>
          {dueOn && (
            <div className={styles.due} style={line(dueOn)} aria-hidden="true">
              <span>{t('project.due', { date: dueDate(dueOn) })}</span>
            </div>
          )}
        </div>
      </div>
      <div className={styles.legend}>
        {pieceStatusSchema.options.map((status) => (
          <Chip key={status} tone={PIECE_TONES[status]}>
            {t(`piece.status.${status}`)}
          </Chip>
        ))}
        {onDates && <span>{t('timeline.hint')}</span>}
      </div>
      {editing && onDates && (
        <DatesDialog
          piece={editing}
          onSave={(dates) => onDates(editing, dates)}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}

function Bar({
  piece,
  scale,
  dueDate,
  onOpen,
  onShift,
}: {
  piece: Piece;
  scale: ReturnType<typeof scaleOf>;
  dueDate: (day: string) => string;
  /** Missing for whoever can only look. */
  onOpen?: () => void;
  onShift: (days: number) => void;
}) {
  const t = useTranslations('timeline');
  const [days, setDays] = useState(0);
  const from = useRef<number>(undefined);
  // After dragging, the browser also says it was clicked.
  const dragged = useRef(false);
  const { title, status } = piece;
  const { startsOn, dueOn } = shiftDates(piece, days);
  const first = startsOn ?? dueOn;
  const last = dueOn ?? startsOn;

  if (!first || !last)
    return onOpen ? (
      <button
        type="button"
        aria-label={t('addDates', { title })}
        onClick={onOpen}
        className={styles.undated}
      >
        {t('noDates')}
      </button>
    ) : (
      <span className={styles.undated}>{t('noDates')}</span>
    );

  const text = dueDate(last);
  const label = startsOn
    ? t('fromTo', { title, from: dueDate(first), to: text })
    : t('until', { title, to: text });
  const look = {
    className: `${styles.bar} ${styles[status]}`,
    style: {
      left: `${scale.at(first)}%`,
      width: `${scale.at(addDays(last, 1)) - scale.at(first)}%`,
    },
  };
  if (!onOpen)
    return (
      <span role="img" aria-label={label} {...look}>
        {text}
      </span>
    );

  const daysTo = (event: PointerEvent<HTMLElement>) => {
    const { width } =
      event.currentTarget.parentElement!.getBoundingClientRect();
    return Math.round(((event.clientX - from.current!) / width) * scale.total);
  };
  return (
    <button
      type="button"
      aria-label={label}
      {...look}
      onPointerDown={(event) => {
        dragged.current = false;
        // A finger moves the page. Touching the bar opens its dates.
        if (event.pointerType === 'touch' || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        from.current = event.clientX;
      }}
      onPointerMove={(event) => {
        if (from.current === undefined) return;
        const next = daysTo(event);
        if (next !== 0) dragged.current = true;
        setDays(next);
      }}
      onPointerUp={(event) => {
        if (from.current === undefined) return;
        const moved = daysTo(event);
        from.current = undefined;
        setDays(0);
        if (moved !== 0) onShift(moved);
      }}
      onPointerCancel={() => {
        from.current = undefined;
        setDays(0);
      }}
      onClick={() => {
        if (!dragged.current) onOpen();
      }}
    >
      {text}
    </button>
  );
}
