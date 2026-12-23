/**
 * Only what is different: the activity says what changed, and nobody undoes
 * what someone else did meanwhile.
 */
export const differences = <T extends object>(before: T, now: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(now).filter(
      ([key, value]) => value !== before[key as keyof T],
    ),
  ) as Partial<T>;

/** What someone writes, in cents. Empty is no amount. */
export const readAmount = (text: string) =>
  text ? Math.round(Number(text) * 100) : null;
