import { describe, expect, it } from 'vitest';
import { readEvents } from './read-events';

const stream = (chunks: Uint8Array[]) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(chunk));
      controller.close();
    },
  });

describe('readEvents', () => {
  it('reads the same however it comes cut', async () => {
    const all = new TextEncoder().encode(
      ':\n\ndata: {"text":"Mañana"}\n\ndata: {"text":"¿sí?"}\n\n',
    );
    for (const size of [1, 7, all.length]) {
      const chunks = [];
      for (let i = 0; i < all.length; i += size)
        chunks.push(all.slice(i, i + size));
      const events = await Array.fromAsync(readEvents(stream(chunks)));
      expect(events).toEqual([{ text: 'Mañana' }, { text: '¿sí?' }]);
    }
  });
});
