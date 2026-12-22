import type { Piece } from '@trazzo/contracts';
import { filterPieces, movePiece } from './order';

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
