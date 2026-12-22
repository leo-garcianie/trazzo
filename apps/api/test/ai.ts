import { ImageModel, type GeneratedImage } from './../src/ai/image-model.js';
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

/** Draws, or fails with the errors the test leaves for the next ones. */
export class FakeImageModel extends ImageModel {
  ready = true;
  readonly prompts: string[] = [];
  readonly failures: Error[] = [];

  generate(prompt: string): Promise<GeneratedImage> {
    this.prompts.push(prompt);
    const failure = this.failures.shift();
    if (failure) return Promise.reject(failure);
    const data = new Uint8Array([1, 2, 3]);
    return Promise.resolve({ data, mimeType: 'image/webp', costUsd: 0.04 });
  }
}
