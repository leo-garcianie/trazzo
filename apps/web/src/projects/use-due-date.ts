import { useFormatter } from 'next-intl';

/** "3 mar", and the year only when it is another one. */
export function useDueDate(today: string) {
  const format = useFormatter();
  return (day: string) =>
    format.dateTime(new Date(day), {
      day: 'numeric',
      month: 'short',
      year: day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
    });
}
