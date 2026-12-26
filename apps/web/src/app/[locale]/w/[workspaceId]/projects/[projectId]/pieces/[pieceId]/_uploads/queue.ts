export type Item<T> = {
  id: number;
  task: T;
  /** From 0 to 1. */
  progress: number;
  /** The code of what went wrong. */
  error: string | null;
};

/** Sends things one at a time. One that fails does not stop the others. */
export class Queue<T> {
  private items: Item<T>[] = [];
  private working = false;
  private last = 0;

  constructor(
    /** Answers null, or the code of what went wrong. */
    private readonly send: (
      task: T,
      onProgress: (part: number) => void,
    ) => Promise<string | null>,
    private readonly tell: (items: Item<T>[]) => void,
    private readonly onSent: (task: T) => void,
  ) {}

  add(tasks: { task: T; error: string | null }[]) {
    const items = tasks.map((task) => ({
      ...task,
      id: ++this.last,
      progress: 0,
    }));
    this.show([...this.items, ...items]);
    void this.work();
  }

  retry(id: number) {
    this.change(id, { error: null, progress: 0 });
    void this.work();
  }

  remove(id: number) {
    this.show(this.items.filter((item) => item.id !== id));
  }

  private async work() {
    if (this.working) return;
    this.working = true;
    let next;
    while ((next = this.items.find(({ error }) => error === null))) {
      const { id, task } = next;
      const error = await this.send(task, (progress) =>
        this.change(id, { progress }),
      ).catch(() => 'unknown');
      if (error === null) {
        this.remove(id);
        this.onSent(task);
      } else this.change(id, { error });
    }
    this.working = false;
  }

  private change(id: number, change: Partial<Item<T>>) {
    this.show(
      this.items.map((item) =>
        item.id === id ? { ...item, ...change } : item,
      ),
    );
  }

  private show(items: Item<T>[]) {
    this.items = items;
    this.tell(items);
  }
}
