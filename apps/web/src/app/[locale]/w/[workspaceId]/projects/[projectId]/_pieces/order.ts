import { pieceStatusSchema, type Piece } from '@trazzo/contracts';

export type Move = Pick<Piece, 'id' | 'status'> & {
  /** The piece right above, or null to go first. */
  afterId: string | null;
};

export type Dates = Pick<Piece, 'id' | 'startsOn' | 'dueOn'>;

/** How the pieces look after a change, before the API answers. */
export function changePieces(pieces: Piece[], change: Move | Dates) {
  if ('status' in change) return movePiece(pieces, change);
  return pieces.map((piece) =>
    piece.id === change.id
      ? { ...piece, ...change, revision: piece.revision + 1 }
      : piece,
  );
}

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

export const SORTS = {
  title: ({ title }) => title,
  kind: ({ kind }) => kind,
  status: ({ status }) => pieceStatusSchema.options.indexOf(status),
  assignee: ({ assignee }) => assignee?.fullName,
  due: ({ dueOn }) => dueOn,
  cost: ({ cost }) => cost?.amountMinor,
} satisfies Record<
  string,
  (piece: Piece) => string | number | null | undefined
>;

export type Sort = { by: keyof typeof SORTS; down: boolean };

/** Whatever has no value goes last, in both directions. */
export function sortPieces(pieces: Piece[], { by, down }: Sort) {
  const valueOf = SORTS[by];
  return pieces.toSorted((one, other) => {
    const [a, b] = [valueOf(one) ?? null, valueOf(other) ?? null];
    if (a === null || b === null)
      return Number(a === null) - Number(b === null);
    const order =
      typeof a === 'number' && typeof b === 'number'
        ? a - b
        : String(a).localeCompare(String(b));
    return down ? -order : order;
  });
}

/** Without accents or capitals: "diseño" is found with "DISENO". */
const plain = (text: string) =>
  text.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
