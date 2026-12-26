import { describe, expect, it } from 'vitest';
import { endOfDay, hasExpired, lastDay } from './expiry';

describe('when a link expires', () => {
  it('works until the end of the day they chose', () => {
    const end = endOfDay('2026-03-05')!;
    expect(lastDay(end)).toBe('2026-03-05');
    expect(new Date(end).getHours()).toBe(23);
  });

  it('never expires without a day', () => {
    expect(endOfDay('')).toBeNull();
    expect(lastDay(null)).toBe('');
    expect(hasExpired(null)).toBe(false);
  });

  it('knows that one has expired', () => {
    expect(hasExpired(endOfDay('2020-01-01'))).toBe(true);
    expect(hasExpired(endOfDay('2999-01-01'))).toBe(false);
  });
});
