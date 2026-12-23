import type { Project } from '@trazzo/contracts';

type Status = 'draft' | 'in_review' | 'on_time' | 'late' | 'delivered';

/** How a project goes, from its pieces and its date. `today` is YYYY-MM-DD. */
export function projectStatus(
  { pieces, dueOn }: Pick<Project, 'pieces' | 'dueOn'>,
  today: string,
): Status {
  const total = countPieces(pieces);
  if (total > 0 && pieces.delivered === total) return 'delivered';
  if (dueOn && dueOn < today) return 'late';
  if (pieces.draft === total) return 'draft';
  return pieces.in_review > 0 ? 'in_review' : 'on_time';
}

export const countPieces = (pieces: Project['pieces']) =>
  Object.values(pieces).reduce((total, count) => total + count, 0);

/** Which day it is for someone. */
export const dayIn = (timeZone: string, date: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(date);

export const todayIn = (timeZone: string) => dayIn(timeZone, new Date());
