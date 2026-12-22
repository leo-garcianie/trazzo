import { projectStatus } from './project-status';

const none = { draft: 0, in_review: 0, approved: 0, delivered: 0 };
const TODAY = '2027-01-10';

describe('projectStatus', () => {
  it.each([
    ['draft', none, null],
    ['draft', { ...none, draft: 2 }, '2027-02-01'],
    ['in_review', { ...none, draft: 1, in_review: 1 }, null],
    ['on_time', { ...none, draft: 1, approved: 1 }, TODAY],
    ['late', { ...none, in_review: 1 }, '2027-01-09'],
    ['late', none, '2027-01-09'],
    ['delivered', { ...none, delivered: 2 }, '2027-01-09'],
  ] as const)('is %s with %o due on %s', (status, pieces, dueOn) => {
    expect(projectStatus({ pieces, dueOn }, TODAY)).toBe(status);
  });
});
