const DAY = 86_400_000;
/** How long a deleted project can be recovered: purge.ts, in the API. */
const KEPT = 30;

/** Every day here is YYYY-MM-DD, without hours or time zones. */
export const daysBetween = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / DAY;

export const addDays = (day: string, count: number) =>
  new Date(Date.parse(day) + count * DAY).toISOString().slice(0, 10);

/** The day a deleted project goes away for good. */
export const goneOn = (deletedOn: string) => addDays(deletedOn, KEPT);

export const mondayOf = (day: string) =>
  addDays(day, -((new Date(day).getUTCDay() + 6) % 7));
