/** The last day a link works, where the person is: "2026-03-05", or "". */
export function lastDay(expiresAt: string | null) {
  if (!expiresAt) return '';
  const date = new Date(expiresAt);
  const two = (part: number) => String(part).padStart(2, '0');
  return [
    date.getFullYear(),
    two(date.getMonth() + 1),
    two(date.getDate()),
  ].join('-');
}

/** That whole day still works. Without a day, it never expires. */
export const endOfDay = (day: string) =>
  day ? new Date(`${day}T23:59:59`).toISOString() : null;

export const hasExpired = (expiresAt: string | null) =>
  expiresAt !== null && new Date(expiresAt) < new Date();
