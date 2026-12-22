import type { Piece } from '@trazzo/contracts';
import { addDays, daysBetween, mondayOf } from '@/projects/days';

/** Whole weeks, from the first day there is something to the last one. */
export function scaleOf(
  pieces: Piece[],
  today: string,
  projectDueOn: string | null,
) {
  const days = [
    ...pieces.flatMap(({ startsOn, dueOn }) => [startsOn, dueOn]),
    ...[today, projectDueOn],
  ]
    .filter((day) => day !== null)
    .sort();
  const start = mondayOf(days[0]);
  // One more week, so there is where to drag to.
  const end = addDays(mondayOf(days.at(-1)!), 14);
  const total = daysBetween(start, end);
  return {
    weeks: Array.from({ length: total / 7 }, (_, week) =>
      addDays(start, week * 7),
    ),
    total,
    /** From 0 to 100: where a day starts. */
    at: (day: string) => (daysBetween(start, day) / total) * 100,
  };
}

/** Both dates move together, and the one that is missing stays that way. */
export const shiftDates = (
  { startsOn, dueOn }: Pick<Piece, 'startsOn' | 'dueOn'>,
  days: number,
) => ({
  startsOn: startsOn && addDays(startsOn, days),
  dueOn: dueOn && addDays(dueOn, days),
});
