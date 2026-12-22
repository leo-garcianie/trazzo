import OpenAI, { type ClientOptions } from 'openai';
import { ImageModel, ImageRefused } from './image-model.js';

const MODEL = 'gpt-image-2.6-flare';
// Dollars per million tokens. See docs/architecture.md.
const PRICE = { input: 5, output: 30 };

export class GptImage extends ImageModel {
  readonly ready = true;
  private readonly client;

  constructor(options: ClientOptions) {
    super();
    // A difficult one can take two minutes. It retries what is worth it.
    this.client = new OpenAI({ timeout: 180_000, ...options });
  }

  async generate(prompt: string, size: { width: number; height: number }) {
    try {
      const { data, usage } = await this.client.images.generate({
        model: MODEL,
        prompt,
        size: `${size.width}x${size.height}`,
        quality: 'medium',
        output_format: 'webp',
        output_compression: 90,
      });
      const image = data?.[0]?.b64_json;
      if (!image) throw new Error('The answer has no image');
      return {
        data: Buffer.from(image, 'base64'),
        mimeType: 'image/webp',
        costUsd:
          ((usage?.input_tokens ?? 0) * PRICE.input +
            (usage?.output_tokens ?? 0) * PRICE.output) /
          1e6,
      };
    } catch (error) {
      if (
        error instanceof OpenAI.APIError &&
        error.code === 'moderation_blocked'
      ) {
        throw new ImageRefused(error.message);
      }
      throw error;
    }
  }
}
