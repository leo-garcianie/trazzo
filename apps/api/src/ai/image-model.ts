export type GeneratedImage = {
  data: Uint8Array;
  mimeType: string;
  costUsd: number;
};

/** The provider does not want to draw this. Asking again will not help. */
export class ImageRefused extends Error {}

/** Who draws for Trazzo IA. The rest of the app does not know who it is. */
export abstract class ImageModel {
  /** False while its key is missing. */
  abstract readonly ready: boolean;
  abstract generate(
    prompt: string,
    size: { width: number; height: number },
  ): Promise<GeneratedImage>;
}

/** While there is no key, everything else works. */
export class MissingImageModel extends ImageModel {
  readonly ready = false;
  generate(): never {
    throw new Error('OPENAI_API_KEY is missing');
  }
}
