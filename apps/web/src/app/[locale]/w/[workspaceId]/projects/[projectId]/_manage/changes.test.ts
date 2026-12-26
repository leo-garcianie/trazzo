import type { Project } from '@trazzo/contracts';
import { readChanges } from './changes';

const LEAD = '3f0c6a52-6f0e-4b43-9a53-0c8f4f0f2a11';
const project = {
  name: 'Spring',
  lead: { id: LEAD, fullName: 'Inés Robles' },
  dueOn: '2027-02-20',
  budget: { amountMinor: 2_400_050, currency: 'MXN' },
  brandKitId: null,
  cover: { key: 'cup', background: 'sage' },
} as Project;

function read(changes: Record<string, string>, cover = project.cover) {
  const form = new FormData();
  const same = {
    name: 'Spring',
    lead: LEAD,
    brandKit: '',
    due: '2027-02-20',
    budget: '24000.5',
  };
  for (const [name, value] of Object.entries({ ...same, ...changes }))
    form.set(name, value);
  return readChanges(project, form, cover);
}

describe('readChanges', () => {
  it('sends nothing when all is the same', () => {
    expect(read({ name: ' Spring ' })).toEqual({});
  });

  it('sends only what is different, with the money in cents', () => {
    expect(read({ budget: '19.99' })).toEqual({ budgetMinor: 1999 });
    const cover = { key: 'cup', background: 'ink' } as const;
    expect(read({}, cover)).toEqual({ cover });
  });

  it('takes away what is left empty', () => {
    expect(read({ lead: '', due: '', budget: '' })).toEqual({
      leadId: null,
      dueOn: null,
      budgetMinor: null,
    });
  });

  it('refuses what is not valid', () => {
    expect(read({ name: '  ' })).toBeNull();
    expect(read({ budget: '-1' })).toBeNull();
  });
});
