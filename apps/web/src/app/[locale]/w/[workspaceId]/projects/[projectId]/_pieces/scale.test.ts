import type { Piece } from '@trazzo/contracts';
import { scaleOf, shiftDates } from './scale';

const piece = (startsOn: string | null, dueOn: string | null) =>
  ({ startsOn, dueOn }) as Piece;

describe('scaleOf', () => {
  it('covers whole weeks, from Monday, with one more at the end', () => {
    // 2027-01-06 is a Wednesday, and 2027-01-17 a Sunday.
    const { weeks, at } = scaleOf(
      [piece('2027-01-06', '2027-01-17'), piece(null, null)],
      '2027-01-08',
      null,
    );
    expect(weeks).toEqual(['2027-01-04', '2027-01-11', '2027-01-18']);
    expect(at('2027-01-04')).toBe(0);
    expect(at('2027-01-25')).toBe(100);
  });

  it('works without pieces, and reaches the date of the project', () => {
    const { weeks } = scaleOf([], '2026-12-30', '2027-01-05');
    expect(weeks).toEqual(['2026-12-28', '2027-01-04', '2027-01-11']);
  });
});

describe('shiftDates', () => {
  it('goes over months and leaps, and keeps what is missing', () => {
    expect(shiftDates(piece('2028-02-27', '2028-03-01'), 2)).toEqual({
      startsOn: '2028-02-29',
      dueOn: '2028-03-03',
    });
    expect(shiftDates(piece(null, '2027-01-01'), -1)).toEqual({
      startsOn: null,
      dueOn: '2026-12-31',
    });
  });
});
