import { moveRange } from './text-range.js';

describe('moveRange', () => {
  const text = 'Hola mundo grande';
  const mundo = { start: 5, end: 10 };
  const move = (after: string) => {
    const range = moveRange(text, after, mundo);
    return range && after.slice(range.start, range.end);
  };

  it.each([
    ['nothing', 'Hola mundo grande', 'mundo'],
    ['text before', 'Hola, querido mundo grande', 'mundo'],
    ['text right before', 'Hola gran mundo grande', 'mundo'],
    ['text after', 'Hola mundo muy grande', 'mundo'],
    ['deleted before', 'mundo grande', 'mundo'],
    ['deleted after', 'Hola mundo', 'mundo'],
    ['a letter inside', 'Hola muundo grande', 'muundo'],
    ['its beginning', 'Hola Xundo grande', 'Xundo'],
    ['the fragment itself', 'Hola grande', null],
    ['everything', '', null],
  ])('follows the fragment after a change in %s', (_what, after, expected) => {
    expect(move(after)).toBe(expected);
  });
});
