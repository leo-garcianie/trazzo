import type { StoredImage } from './content.js';

/** Width, height and bytes of what is in apps/api/portfolio. */
export const IMAGES: Record<string, [number, number, number]> = {
  'fernly-feed': [1254, 1254, 247688],
  'fernly-story': [1024, 1536, 312573],
  'harlow-candle': [1672, 941, 133105],
  'harlow-feed': [1254, 1254, 165239],
  'harlow-logo': [1000, 1000, 24887],
  'harlow-set': [1672, 941, 189801],
  'harlow-story': [941, 1672, 150382],
  'osa-cans': [1536, 1024, 185634],
  'osa-peach': [1254, 1254, 185419],
  'pedalia-feed': [1254, 1254, 189431],
  'pedalia-logo': [1000, 1000, 37108],
  'pedalia-story': [941, 1672, 325444],
  'pedalia-street': [1672, 941, 245074],
  'tidewell-feed': [1254, 1254, 536286],
  'tidewell-poster': [1024, 1536, 473702],
  'velmora-line': [1402, 1122, 64070],
  'velmora-logo': [1000, 1000, 16766],
  'velmora-serum': [1024, 1310, 58275],
};

/** Where `pnpm --filter api demo:upload` leaves them in Storage. */
export const imagePath = (name: string) => `demo/portfolio/${name}.jpg`;

export function findImage(name: string): StoredImage {
  const [width, height, sizeBytes] = IMAGES[name];
  return { path: imagePath(name), width, height, sizeBytes };
}
