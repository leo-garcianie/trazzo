import type { Piece } from '@trazzo/contracts';

export type Move = Pick<Piece, 'id' | 'status'> & {
  /** The piece right above, or null to go first. */
  afterId: string | null;
};

/** How the board looks after a move, before the API answers. */
export function movePiece(pieces: Piece[], { id, status, afterId }: Move) {
  const piece = pieces.find((piece) => piece.id === id);
  if (!piece) return pieces;
  const others = pieces.filter((other) => other !== piece);
  // Only the order inside each column matters.
  const index = others.findIndex((other) => other.id === afterId) + 1;
  // Each change adds one: the next move of this piece has to say it.
  return others.toSpliced(index, 0, {
    ...piece,
    status,
    revision: piece.revision + 1,
  });
}

export type Filter = { q: string; kind: string; assignee: string };

export function filterPieces(pieces: Piece[], filter: Filter) {
  const q = plain(filter.q);
  return pieces.filter(
    ({ title, summary, kind, assignee }) =>
      plain(`${title} ${summary}`).includes(q) &&
      (!filter.kind || kind === filter.kind) &&
      (!filter.assignee || assignee?.id === filter.assignee),
  );
}

/** Without accents or capitals: "diseño" is found with "DISENO". */
const plain = (text: string) =>
  text.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
