import { PIECE_MOVES, type Piece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { Menu } from '@/components/menu/menu';

/** What dragging does, for keyboards and phones. */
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
  return (
    <Menu
      id={`piece-${id}`}
      label={t('board.options', { title })}
      options={[
        ...PIECE_MOVES[status].map((to) => ({
          text: t('board.moveTo', { status: t(`piece.status.${to}`) }),
          run: () => onStatus(to),
        })),
        ...(onUp ? [{ text: t('board.up'), run: onUp }] : []),
        ...(onDown ? [{ text: t('board.down'), run: onDown }] : []),
      ]}
    />
  );
}
