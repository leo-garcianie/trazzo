import type { Document, DocumentContent } from '@trazzo/contracts';
import { Turn } from './turn';

const id = '0f0e0d0c-0b0a-4908-8706-050403020100';
const content: DocumentContent = { type: 'doc', content: [] };
const at = (revision: number): Document => ({
  pieceId: id,
  content,
  revision,
  updatedBy: { id, fullName: 'Julia' },
  updatedAt: '2030-01-01T10:00:00.000Z',
  editing: null,
});
const conflict = (code: string) =>
  Response.json(
    { code, message: '', requestId: id, details: {} },
    { status: 409 },
  );

describe('Turn', () => {
  const api = vi.fn<typeof fetch>();
  const asked = () =>
    api.mock.calls.map(([, init]) => {
      const { revision } = JSON.parse((init?.body as string) ?? '{}') as {
        revision?: number;
      };
      return `${init?.method} ${revision ?? ''}`.trim();
    });
  const tell = vi.fn();
  beforeEach(() => {
    vi.stubGlobal('fetch', api.mockReset());
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(
      new AbortController().signal,
    );
    vi.useFakeTimers();
    tell.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const start = () => new Turn(at(3), tell, () => {});

  it('saves over the last revision, and gives the turn back', async () => {
    api.mockResolvedValueOnce(Response.json(at(4)));
    api.mockResolvedValueOnce(Response.json(at(5)));
    api.mockResolvedValueOnce(new Response(null, { status: 204 }));
    const turn = start();
    turn.change(() => content);
    await vi.advanceTimersByTimeAsync(2000);
    turn.change(() => content);
    expect(await turn.finish()).toBe(true);
    await turn.leave();
    expect(asked()).toEqual(['PUT 3', 'PUT 4', 'DELETE']);
  });

  it('knows its own save when the answer was lost', async () => {
    api.mockRejectedValueOnce(new Error('offline'));
    api.mockResolvedValueOnce(conflict('document.revision_conflict'));
    api.mockResolvedValueOnce(Response.json(at(4)));
    api.mockResolvedValueOnce(Response.json(at(5)));
    const turn = start();
    turn.change(() => content);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(asked()).toEqual(['PUT 3', 'PUT 3', 'POST', 'PUT 4']);
    expect(tell).toHaveBeenLastCalledWith('saved');
  });

  it('stops when someone else changed the text', async () => {
    api.mockResolvedValueOnce(conflict('document.revision_conflict'));
    const turn = start();
    turn.change(() => content);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(asked()).toEqual(['PUT 3']);
    expect(tell).toHaveBeenLastCalledWith('blocked');
  });

  it('keeps the turn of who is thinking, unless it is gone', async () => {
    api.mockResolvedValueOnce(Response.json(at(3)));
    api.mockResolvedValueOnce(conflict('document.locked'));
    const turn = start();
    await turn.keep();
    expect(api).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(30_000);
    await turn.keep();
    expect(tell).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(30_000);
    await turn.keep();
    expect(tell).toHaveBeenLastCalledWith('blocked');
  });
});
