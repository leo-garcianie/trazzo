import {
  TextModel,
  type ChatPart,
  type ChatRequest,
  type RewriteRequest,
} from './../src/ai/text-model.js';

const DONE: ChatPart = { type: 'end', reason: 'done', costUsd: 0.01 };

/** Says what the test prepares, and remembers what it was asked. */
export class FakeTextModel extends TextModel {
  ready = true;
  readonly chats: ChatRequest[] = [];
  readonly rewrites: RewriteRequest[] = [];
  parts: ChatPart[] = [{ type: 'text', text: 'Hola' }, DONE];
  /** Writes the text parts and then waits until someone stops it. */
  waits = false;
  options: string[] | null | Error = ['A', 'B', 'C'];

  says(text: string, end: Partial<Extract<ChatPart, { type: 'end' }>> = {}) {
    this.parts = [{ type: 'text', text }, { ...DONE, ...end } as ChatPart];
  }

  async *chat(request: ChatRequest): AsyncGenerator<ChatPart> {
    this.chats.push(request);
    const { signal } = request;
    for (const part of this.parts) {
      if (part.type === 'end' && this.waits) {
        await new Promise((resolve) =>
          signal.addEventListener('abort', resolve),
        );
        yield { ...part, reason: 'cut' };
        return;
      }
      yield part;
    }
  }

  rewrite(request: RewriteRequest) {
    this.rewrites.push(request);
    const { options } = this;
    if (options instanceof Error) return Promise.reject(options);
    return Promise.resolve({ options, costUsd: 0.0001 });
  }
}
