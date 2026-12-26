import type { Piece } from '@trazzo/contracts';
import { useParams } from 'next/navigation';
import { ListLink } from '@/components/list-link/list-link';
import { pieceHref } from '@/projects/piece-href';

/** The title of a piece, which opens it. */
export function PieceLink({
  piece: { id, projectId, title },
  className,
}: {
  piece: Piece;
  className?: string;
}) {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  return (
    <ListLink
      href={pieceHref(workspaceId, projectId, id)}
      // What is dragged is the card, not its address.
      draggable={false}
      className={className}
    >
      {title}
    </ListLink>
  );
}
