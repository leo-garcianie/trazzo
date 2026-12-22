import { GptImage } from './gpt-image.js';
import { ImageRefused } from './image-model.js';

function gptWith(body: object, status = 200) {
  const sent: unknown[] = [];
  const model = new GptImage({
    apiKey: 'test',
    maxRetries: 0,
    fetch: (_url, init) => {
      sent.push(JSON.parse(init?.body as string));
      return Promise.resolve(Response.json(body, { status }));
    },
  });
  return { model, sent };
}
const SIZE = { width: 1008, height: 1792 };

describe('GptImage', () => {
  it('returns the image and what it cost', async () => {
    const { model, sent } = gptWith({
      data: [{ b64_json: Buffer.from('image').toString('base64') }],
      usage: { input_tokens: 100, output_tokens: 1400, total_tokens: 1500 },
    });
    const image = await model.generate('Una bolsa', SIZE);
    expect(Buffer.from(image.data).toString()).toBe('image');
    // 100 x $5 + 1,400 x $30, per million.
    expect(image.costUsd).toBeCloseTo(0.0425, 6);
    expect(sent[0]).toMatchObject({
      model: 'gpt-image-2.6-flare',
      size: '1008x1792',
      quality: 'medium',
    });
  });

  it('tells a refusal from a failure', async () => {
    const error = { code: 'moderation_blocked', message: 'No' };
    const blocked = gptWith({ error }, 400).model.generate('A', SIZE);
    await expect(blocked).rejects.toBeInstanceOf(ImageRefused);
    const down = gptWith({ error: { message: 'Down' } }, 500);
    const failed = down.model.generate('A', SIZE);
    await expect(failed).rejects.not.toBeInstanceOf(ImageRefused);
  });
});
