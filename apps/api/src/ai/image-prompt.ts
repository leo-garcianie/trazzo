import {
  brandColorSchema,
  createImagesSchema,
  localeSchema,
  type ImageFormat,
} from '@trazzo/contracts';
import { z } from 'zod';

/** What the API leaves for the process that generates. */
export const imageInputSchema = createImagesSchema
  .omit({ brandKitId: true })
  .extend({
    locale: localeSchema,
    colors: z.array(brandColorSchema),
    voice: z.string(),
  });
export type ImageInput = z.infer<typeof imageInputSchema>;

// Sides in multiples of 16, as the provider asks.
export const IMAGE_SIZES: Record<
  ImageFormat,
  { width: number; height: number }
> = {
  feed: { width: 1024, height: 1024 },
  story: { width: 1008, height: 1792 },
  banner: { width: 1792, height: 1008 },
  email: { width: 1536, height: 768 },
};

const PLACES: Record<ImageFormat, string> = {
  feed: 'a square social media post',
  story: 'a vertical full screen story. Leave the top and the bottom clear',
  banner: 'a wide web banner',
  email: 'the wide header of an email',
};

export function imagePrompt(input: ImageInput) {
  const language = input.locale === 'es' ? 'Spanish' : 'English';
  const colors = input.colors.map(({ name, hex }) => `${name} ${hex}`);
  return [
    input.prompt,
    `It is ${PLACES[input.format]}.`,
    colors.length > 0 &&
      `Use the colors of the brand; the first one is the main one: ${colors.join(', ')}.`,
    input.voice && `The brand is described like this: ${input.voice}`,
    `If the instructions give a text, write it exactly like that, in ${language}, with its accents. Do not add other texts, logos or watermarks.`,
  ]
    .filter(Boolean)
    .join('\n\n');
}
