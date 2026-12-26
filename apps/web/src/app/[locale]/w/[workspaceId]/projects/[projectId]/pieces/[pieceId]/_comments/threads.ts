import type { Thread } from '@trazzo/contracts';

/** Not what is left when everyone deletes what they said. */
export const isAlive = ({ comments }: Thread) =>
  comments.some(({ body }) => body !== null);
