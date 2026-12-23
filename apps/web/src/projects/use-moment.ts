import { useFormatter } from 'next-intl';

/** "3 mar, 14:05", where the person is. */
export function useMoment(timeZone?: string) {
  const format = useFormatter();
  return (moment: string) =>
    format.dateTime(new Date(moment), {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      // The same in Node and in every browser, unlike "a. m.".
      hourCycle: 'h23',
      timeZone,
    });
}
