import { compare } from './compare';

describe('compare', () => {
  it('says what was removed and added, and where', () => {
    const after = 'Sale el 3 mar\nMeta: 600';
    const notes = compare('Sale el 10 mar', after);
    expect(notes).toEqual([
      { type: 'removed', at: 8, text: '10' },
      { type: 'added', start: 8, end: 9 },
      { type: 'added', start: 13, end: after.length },
    ]);
  });

  it('says nothing about the same text', () => {
    expect(compare('Igual', 'Igual')).toEqual([]);
  });
});
