import {
  textLines,
  type DocumentContent,
  type DocumentNode,
} from '@trazzo/contracts';

/** Something to point out in a text, counting letters of `plainText`. */
export type Note =
  | { type: 'comment'; id: string; start: number; end: number }
  | { type: 'added'; start: number; end: number }
  | { type: 'removed'; at: number; text: string };

export type Piece = {
  start: number;
  text: string;
  type?: 'comment' | 'added' | 'removed';
  /** The comments that begin here. */
  ids: string[];
};

/** Each text of a document, cut where a note starts or ends. */
export function cutText(content: DocumentContent, notes: Note[]) {
  const pieces = new Map<DocumentNode, Piece[]>();
  const removed = notes.filter((note) => note.type === 'removed');
  const ranges = notes.filter((note) => note.type !== 'removed');
  const seen = new Set<string>();
  let start = 0;
  for (const line of textLines(content)) {
    for (const node of line) {
      const text = node.text ?? '\n';
      if (node.type === 'text')
        pieces.set(node, cut(text, start, ranges, removed, seen));
      start += text.length;
    }
    // The end of the line.
    start += 1;
  }
  return { pieces, rest: removed.map(({ text }) => text) };
}

function cut(
  text: string,
  start: number,
  ranges: Exclude<Note, { type: 'removed' }>[],
  removed: Extract<Note, { type: 'removed' }>[],
  seen: Set<string>,
) {
  const end = start + text.length;
  const gone: typeof removed = [];
  // They are in order, and each one goes in the first place where it fits.
  while (removed.length > 0 && removed[0].at <= end)
    gone.push(removed.shift()!);
  const inside = [
    ...ranges.flatMap((range) => [range.start, range.end]),
    ...gone.map(({ at }) => at),
  ].filter((at) => at > start && at < end);
  const cuts = [...new Set([start, ...inside, end])].sort((a, b) => a - b);
  const showGone = (from: number, to: number) =>
    gone
      .filter(({ at }) => at >= from && at < to)
      .map(({ text }): Piece => ({
        start: from,
        text,
        type: 'removed',
        ids: [],
      }));
  const pieces = cuts.slice(0, -1).flatMap((from, index) => {
    const to = cuts[index + 1];
    const over = ranges.filter((range) => range.start < to && range.end > from);
    const ids = over.flatMap((range) =>
      range.type === 'comment' && !seen.has(range.id) ? [range.id] : [],
    );
    ids.forEach((id) => seen.add(id));
    const piece: Piece = {
      start: from,
      text: text.slice(from - start, to - start),
      type: over[0]?.type,
      ids,
    };
    // What was before the start of this text also goes here.
    return [...showGone(index === 0 ? 0 : from, to), piece];
  });
  return [...pieces, ...showGone(end, end + 1)];
}
