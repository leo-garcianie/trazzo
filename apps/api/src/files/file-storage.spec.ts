import { SupabaseStorage } from './file-storage.js';

describe('SupabaseStorage', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('gives the same address for a while, so it is not downloaded again', async () => {
    vi.useFakeTimers();
    let signed = 0;
    vi.stubGlobal('fetch', () =>
      Promise.resolve(Response.json({ signedURL: `/signed/${++signed}` })),
    );
    const storage = new SupabaseStorage('https://storage.test', 'key');
    const first = await storage.viewUrl('a.png');
    expect(await storage.viewUrl('a.png')).toBe(first);
    expect(await storage.viewUrl('b.png')).not.toBe(first);
    expect(await storage.viewUrl('a.png', 'A.png')).not.toBe(first);
    vi.advanceTimersByTime(31 * 60_000);
    expect(await storage.viewUrl('a.png')).not.toBe(first);
  });
});
