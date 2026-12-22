import type { Piece } from '@trazzo/contracts';
import {
  changePieces,
  filterPieces,
  movePiece,
  sortPieces,
  type Sort,
} from './order';

const piece = (id: string, status: Piece['status'], more = {}) =>
  ({
    ...{ id, status, title: id, summary: '', kind: 'copy', revision: 1 },
    ...{ assignee: null, ...more },
  }) as Piece;
const ids = (pieces: Piece[], status: Piece['status']) =>
  pieces.filter((piece) => piece.status === status).map(({ id }) => id);

describe('movePiece', () => {
  const pieces = [
    ...[piece('a', 'draft'), piece('b', 'draft'), piece('c', 'draft')],
    ...[piece('x', 'in_review'), piece('y', 'in_review')],
  ];

  it.each([
    [null, ['a', 'x', 'y']],
    ['x', ['x', 'a', 'y']],
    ['y', ['x', 'y', 'a']],
  ])('goes to another column after %s', (afterId, order) => {
    const moved = movePiece(pieces, { id: 'a', status: 'in_review', afterId });
    expect(ids(moved, 'in_review')).toEqual(order);
    expect(ids(moved, 'draft')).toEqual(['b', 'c']);
    expect(moved.find(({ id }) => id === 'a')!.revision).toBe(2);
  });

  it.each([
    ['c', null, ['c', 'a', 'b']],
    ['a', 'b', ['b', 'a', 'c']],
  ])('changes the order of %s in its column', (id, afterId, order) => {
    const moved = movePiece(pieces, { id, status: 'draft', afterId });
    expect(ids(moved, 'draft')).toEqual(order);
  });
});

describe('changePieces', () => {
  it('changes the dates of one piece, and nothing else', () => {
    const [a, b] = [piece('a', 'draft'), piece('b', 'draft')];
    const dates = { startsOn: '2027-01-01', dueOn: null };
    expect(changePieces([a, b], { id: 'a', ...dates })).toEqual([
      { ...a, ...dates, revision: 2 },
      b,
    ]);
  });
});

describe('sortPieces', () => {
  const pieces = [
    piece('b', 'approved', { dueOn: '2027-02-01', cost: { amountMinor: 900 } }),
    piece('c', 'draft', { dueOn: null, cost: null }),
    piece('a', 'in_review', {
      dueOn: '2027-01-01',
      cost: { amountMinor: 1000 },
    }),
  ];

  it.each([
    ['title', false, 'abc'],
    ['title', true, 'cba'],
    ['status', false, 'cab'],
    ['due', false, 'abc'],
    ['due', true, 'bac'],
    ['cost', false, 'bac'],
  ] as const)('by %s (down: %s) gives %s', (by, down, order) => {
    const sort: Sort = { by, down };
    expect(
      sortPieces(pieces, sort)
        .map(({ id }) => id)
        .join(''),
    ).toBe(order);
  });
});

describe('filterPieces', () => {
  const ana = { id: 'ana', fullName: 'Ana' };
  const pieces = [
    piece('Diseño', 'draft', { kind: 'creative', assignee: ana }),
    piece('Brief', 'draft', { summary: 'Para el diseño' }),
    piece('Logo', 'draft', { kind: 'creative' }),
  ];
  const all = { q: '', kind: '', assignee: '' };

  it.each([
    [{}, 3],
    [{ q: ' DISENO ' }, 2],
    [{ kind: 'creative' }, 2],
    [{ kind: 'creative', assignee: 'ana' }, 1],
    [{ q: 'nada' }, 0],
  ])('with %o finds %i', (filter, count) => {
    expect(filterPieces(pieces, { ...all, ...filter })).toHaveLength(count);
  });
});
