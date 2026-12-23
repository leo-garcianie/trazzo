/** Someone who keeps writing also saves: this is not a pause, it is a rhythm. */
const RHYTHM = 1500;
const RETRY = 5000;

export type SaveState =
  | 'saved'
  | 'unsaved'
  | 'saving'
  /** It is trying again on its own. */
  | 'failed'
  /** It will never be saved: someone else changed the text, for example. */
  | 'blocked';

/** What may go well in the next try. */
const TEMPORARY = ['unknown', 'internal.error', 'request.rate_limited'];

/** Saves what someone writes, one time after another and never two at once. */
export class Autosave<T> {
  private pending: (() => T) | null = null;
  private timer?: ReturnType<typeof setTimeout>;
  private last: Promise<unknown> = Promise.resolve();
  private blocked = false;

  constructor(
    /** Answers null, or the code of what went wrong. */
    private readonly save: (content: T) => Promise<string | null>,
    private readonly tell: (state: SaveState) => void,
  ) {}

  /** `read` gives the last content, for when its time comes. */
  change(read: () => T) {
    if (this.blocked) return;
    this.pending = read;
    this.tell('unsaved');
    this.timer ??= setTimeout(() => void this.flush(), RHYTHM);
  }

  /** Saves now what is missing. Answers if nothing is missing anymore. */
  flush(): Promise<boolean> {
    clearTimeout(this.timer);
    this.timer = undefined;
    const answer = this.last.then(() => this.run());
    this.last = answer;
    return answer;
  }

  /** Nothing else can be saved. */
  block() {
    this.blocked = true;
    clearTimeout(this.timer);
    this.tell('blocked');
  }

  private async run() {
    if (this.blocked) return false;
    const read = this.pending;
    if (!read) return true;
    this.pending = null;
    this.tell('saving');
    const error = await this.save(read());
    if (error === null) {
      this.tell(this.pending ? 'unsaved' : 'saved');
      return !this.pending;
    }
    if (!TEMPORARY.includes(error)) {
      this.block();
      return false;
    }
    this.pending ??= read;
    this.tell('failed');
    this.timer ??= setTimeout(() => void this.flush(), RETRY);
    return false;
  }
}
