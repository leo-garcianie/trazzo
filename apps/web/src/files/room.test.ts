import { isNearlyFull } from './room';

describe('isNearlyFull', () => {
  it('starts at 80 %', () => {
    expect(isNearlyFull({ usedBytes: 79, limitBytes: 100 })).toBe(false);
    expect(isNearlyFull({ usedBytes: 80, limitBytes: 100 })).toBe(true);
  });
});
