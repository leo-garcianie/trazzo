import { existsSync, globSync } from 'node:fs';
import { dirname, join } from 'node:path';

describe('pages of a workspace', () => {
  it('say at once that they are loading', () => {
    const pages = globSync('src/app/*/w/**/page.tsx');
    expect(pages.length).toBeGreaterThan(5);
    const slow = pages.filter(
      (page) => !existsSync(join(dirname(page), 'loading.tsx')),
    );
    expect(slow).toEqual([]);
  });
});
