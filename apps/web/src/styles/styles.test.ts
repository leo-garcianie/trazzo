import { globSync, readFileSync } from 'node:fs';

describe('styles', () => {
  it('takes every color from tokens.css', () => {
    const files = globSync('src/**/*.css').filter(
      (file) => !file.endsWith('tokens.css'),
    );
    expect(files.length).toBeGreaterThan(5);
    const loose = files.filter((file) =>
      /#[\da-f]{3,8}\b|\b(rgb|hsl|oklch)a?\(/i.test(readFileSync(file, 'utf8')),
    );
    expect(loose).toEqual([]);
  });
});
