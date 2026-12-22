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

/** Negative when it has passed. Both are YYYY-MM-DD. */
export const daysUntil = (day: string, today: string) =>
  (Date.parse(day) - Date.parse(today)) / 86_400_000;

/** Which day it is for someone. */
export const todayIn = (timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());
