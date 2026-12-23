import type { Piece } from '@trazzo/contracts';
import { readChanges } from './changes';

const piece = {
  title: 'Press kit',
  summary: 'One\nTwo',
  assignee: null,
  startsOn: '2027-01-05',
  dueOn: '2027-01-31',
  cost: { amountMinor: 150_050, currency: 'MXN' },
  revision: 4,
} as Piece;

function read(changes: Record<string, string>) {
  const form = new FormData();
  const same = {
    title: 'Press kit',
    summary: 'One\nTwo',
    assignee: '',
    starts: '2027-01-05',
    due: '2027-01-31',
    cost: '1500.5',
  };
  for (const [name, value] of Object.entries({ ...same, ...changes }))
    form.set(name, value);
  return readChanges(piece, form);
}

describe('readChanges', () => {
  it('sends only what is different, and the revision', () => {
    expect(read({})).toEqual({ revision: 4 });
    expect(read({ summary: '', cost: '' })).toEqual({
      summary: '',
      costMinor: null,
      revision: 4,
    });
  });

  it('refuses what is not valid', () => {
    expect(read({ title: ' ' })).toBeNull();
    expect(read({ starts: '2027-02-01' })).toBeNull();
  });
});
