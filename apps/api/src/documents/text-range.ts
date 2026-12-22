type Range = { start: number; end: number };

/**
 * Where a fragment ends up after a change in the text around it, or null if
 * the fragment was deleted. A save is a small change, so what is equal at the
 * beginning and at the end tells which part changed.
 */
export function moveRange(
  before: string,
  after: string,
  { start, end }: Range,
): Range | null {
  const shortest = Math.min(before.length, after.length);
  let head = 0;
  while (head < shortest && before[head] === after[head]) head++;
  let tail = 0;
  while (
    tail < shortest - head &&
    before[before.length - 1 - tail] === after[after.length - 1 - tail]
  ) {
    tail++;
  }
  const changedUntil = before.length - tail;
  const shift = after.length - before.length;

  let newStart = after.length - tail;
  if (start >= changedUntil) newStart = start + shift;
  else if (start <= head) newStart = start;

  let newEnd = head;
  if (end <= head) newEnd = end;
  else if (end >= changedUntil) newEnd = end + shift;

  return newStart < newEnd ? { start: newStart, end: newEnd } : null;
}
