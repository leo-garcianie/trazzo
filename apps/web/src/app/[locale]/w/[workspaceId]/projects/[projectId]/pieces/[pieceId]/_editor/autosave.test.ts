import { Autosave, type SaveState } from './autosave';

describe('Autosave', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function start(...answers: (string | null)[]) {
    const saved: string[] = [];
    const states: SaveState[] = [];
    const autosave = new Autosave<string>(
      (text) => {
        saved.push(text);
        return Promise.resolve(answers.shift() ?? null);
      },
      (state) => states.push(state),
    );
    return { autosave, saved, states };
  }

  it('saves the last text while someone keeps writing', async () => {
    const { autosave, saved, states } = start();
    for (const text of ['a', 'ab', 'abc', 'abcd']) {
      autosave.change(() => text);
      await vi.advanceTimersByTimeAsync(500);
    }
    expect(saved).toEqual(['abc']);
    await vi.advanceTimersByTimeAsync(1500);
    expect(saved).toEqual(['abc', 'abcd']);
    expect(states.at(-1)).toBe('saved');
  });

  it('tries again when the connection fails, with what is new', async () => {
    const { autosave, saved, states } = start('unknown');
    autosave.change(() => 'a');
    expect(await autosave.flush()).toBe(false);
    expect(states.at(-1)).toBe('failed');
    autosave.change(() => 'ab');
    await vi.advanceTimersByTimeAsync(5000);
    expect(saved).toEqual(['a', 'ab']);
    expect(states.at(-1)).toBe('saved');
  });

  it('never saves over what someone else wrote', async () => {
    const { autosave, saved, states } = start('document.revision_conflict');
    autosave.change(() => 'a');
    expect(await autosave.flush()).toBe(false);
    autosave.change(() => 'ab');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(saved).toEqual(['a']);
    expect(states.at(-1)).toBe('blocked');
  });

  it('waits for the one before', async () => {
    const saved: string[] = [];
    const answers: (() => void)[] = [];
    const autosave = new Autosave<string>(
      (text) => {
        saved.push(text);
        return new Promise((done) => answers.push(() => done(null)));
      },
      () => {},
    );
    autosave.change(() => 'a');
    const first = autosave.flush();
    await vi.advanceTimersByTimeAsync(0);
    autosave.change(() => 'ab');
    const second = autosave.flush();
    await vi.advanceTimersByTimeAsync(0);
    expect(saved).toEqual(['a']);
    answers[0]();
    // Something new was written meanwhile.
    expect(await first).toBe(false);
    await vi.advanceTimersByTimeAsync(0);
    answers[1]();
    expect(await second).toBe(true);
    expect(saved).toEqual(['a', 'ab']);
  });
});
