import {
  documentSchema,
  type Document,
  type DocumentContent,
} from '@trazzo/contracts';
import { ask, send } from '@/browser/api';
import { Autosave, type SaveState } from './autosave';

/** The turn lasts a minute: docs/api.md. */
export const KEEP_TURN = 30_000;

/** The turn of someone to write a text: saves it, and is given back. */
export class Turn {
  private readonly path: string;
  private readonly autosave: Autosave<DocumentContent>;
  private revision: number;
  private lastContact = Date.now();
  private state: SaveState = 'saved';
  /** The last save got no answer, so nobody knows if it arrived. */
  private unsure = false;
  private over = false;

  constructor(
    { pieceId, revision }: Document,
    private readonly tell: (state: SaveState) => void,
    private readonly onSaved: (at: string) => void,
  ) {
    this.path = `/pieces/${pieceId}/document`;
    this.revision = revision;
    this.autosave = new Autosave(
      (content) => this.save(content),
      (state) => {
        this.state = state;
        this.tell(state);
      },
    );
  }

  change(read: () => DocumentContent) {
    this.autosave.change(read);
  }

  /** For whoever stops to think. Those who write keep it by saving. */
  async keep() {
    if (this.over || this.state === 'blocked') return;
    if (Date.now() - this.lastContact < KEEP_TURN) return;
    const { data, error } = await this.take();
    // Someone took it, or took it and left, while this computer slept.
    // Without an answer, the next save will tell.
    const lost =
      data && this.state === 'saved' && data.revision > this.revision;
    if (error === 'document.locked' || lost) this.autosave.block();
  }

  /** Answers false if something could still not be saved. */
  async finish() {
    if (this.over) return true;
    if (this.state !== 'blocked' && !(await this.autosave.flush()))
      return false;
    await this.giveBack();
    return true;
  }

  /** When they go to another page there is nobody to ask. */
  async leave() {
    if (this.over) return;
    await this.autosave.flush();
    await this.giveBack();
  }

  private async giveBack() {
    this.over = true;
    await send('DELETE', `${this.path}/lock`);
  }

  private take() {
    this.lastContact = Date.now();
    return ask('POST', `${this.path}/lock`, documentSchema);
  }

  private async save(content: DocumentContent) {
    const put = () =>
      ask('PUT', this.path, documentSchema, {
        revision: this.revision,
        content,
      });
    let { data, error } = await put();
    if (error === 'document.revision_conflict' && (await this.wasMine()))
      ({ data, error } = await put());
    this.unsure = error === 'unknown';
    if (data) {
      this.revision = data.revision;
      this.lastContact = Date.now();
      this.onSaved(data.updatedAt);
    }
    return error;
  }

  /** The save that got no answer did arrive, and nothing came after it. */
  private async wasMine() {
    if (!this.unsure) return false;
    const { data } = await this.take();
    if (data?.revision !== this.revision + 1) return false;
    this.revision = data.revision;
    return true;
  }
}
