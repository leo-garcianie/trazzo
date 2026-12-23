import { Queue, type Item } from './queue';

describe('Queue', () => {
  function start(fail: string[] = []) {
    const asked: string[] = [];
    const sent: string[] = [];
    let items: Item<string>[] = [];
    const queue = new Queue<string>(
      (task, onProgress) => {
        asked.push(task);
        onProgress(0.5);
        const at = fail.indexOf(task);
        if (at < 0) return Promise.resolve(null);
        fail.splice(at, 1);
        return Promise.resolve('unknown');
      },
      (now) => (items = now),
      (task) => sent.push(task),
    );
    const add = (...tasks: string[]) =>
      queue.add(tasks.map((task) => ({ task, error: null })));
    return { queue, add, asked, sent, items: () => items };
  }

  it('sends one after another, in order', async () => {
    const { add, sent, items } = start();
    add('a', 'b');
    add('c');
    await vi.waitFor(() => expect(sent).toEqual(['a', 'b', 'c']));
    expect(items()).toEqual([]);
  });

  it('goes on after a failure, and tries that one again', async () => {
    const { queue, add, asked, sent, items } = start(['a']);
    add('a', 'b');
    await vi.waitFor(() => expect(sent).toEqual(['b']));
    expect(items()).toMatchObject([{ task: 'a', error: 'unknown' }]);
    queue.retry(items()[0].id);
    await vi.waitFor(() => expect(sent).toEqual(['b', 'a']));
    expect(asked).toEqual(['a', 'b', 'a']);
  });

  it('does not send what is already wrong', async () => {
    const { queue, asked, sent, items } = start();
    queue.add([
      { task: 'a', error: 'file.too_large' },
      { task: 'b', error: null },
    ]);
    await vi.waitFor(() => expect(sent).toEqual(['b']));
    expect(asked).toEqual(['b']);
    queue.remove(items()[0].id);
    expect(items()).toEqual([]);
  });
});
