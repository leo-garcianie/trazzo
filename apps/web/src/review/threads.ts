import type { Thread } from '@trazzo/contracts';

/** Not what is left when everyone deletes what they said. */
export const isAlive = ({ comments }: Thread) =>
  comments.some(({ body }) => body !== null);

/** Where the open conversations about a fragment are. */
export const commentNotes = (threads: Thread[]) =>
  threads.flatMap((thread) => {
    const { id, anchor, resolvedAt } = thread;
    if (anchor.type !== 'text' || anchor.start === null || resolvedAt)
      return [];
    if (!isAlive(thread)) return [];
    const { start, end } = anchor;
    return [{ type: 'comment' as const, id, start, end: end! }];
  });
