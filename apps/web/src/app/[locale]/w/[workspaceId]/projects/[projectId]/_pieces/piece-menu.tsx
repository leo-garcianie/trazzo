import { PIECE_MOVES, type Piece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/icon/icon';
import styles from './piece-menu.module.css';

/** What dragging does, for keyboards and phones. The browser opens it. */
export function PieceMenu({
  piece: { id, title, status },
  onStatus,
  onUp,
  onDown,
}: {
  piece: Piece;
  onStatus: (status: Piece['status']) => void;
  onUp?: () => void;
  onDown?: () => void;
}) {
  const t = useTranslations();
  const menu = `menu-${id}`;
  const options = [
    ...PIECE_MOVES[status].map((to) => ({
      text: t('board.moveTo', { status: t(`piece.status.${to}`) }),
      run: () => onStatus(to),
    })),
    ...(onUp ? [{ text: t('board.up'), run: onUp }] : []),
    ...(onDown ? [{ text: t('board.down'), run: onDown }] : []),
  ];
  return (
    <>
      <button
        type="button"
        id={`piece-${id}`}
        popoverTarget={menu}
        aria-label={t('board.options', { title })}
        className={styles.button}
      >
        <Icon name="more" size={16} />
      </button>
      <div id={menu} popover="auto" className={styles.menu}>
        {options.map(({ text, run }) => (
          <button
            key={text}
            type="button"
            popoverTarget={menu}
            popoverTargetAction="hide"
            onClick={run}
            className={styles.option}
          >
            {text}
          </button>
        ))}
      </div>
    </>
  );
}
