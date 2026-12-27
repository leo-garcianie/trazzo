import type { StoredImage } from './content.js';

/** Width, height and bytes of what is in apps/api/portfolio. */
export const IMAGES: Record<string, [number, number, number]> = {
  'fernly-feed': [1000, 1000, 115900],
  'fernly-story': [667, 1000, 102928],
  'harlow-candle': [1000, 563, 36894],
  'harlow-feed': [1000, 1000, 73763],
  'harlow-logo': [600, 600, 9104],
  'harlow-set': [1000, 563, 56582],
  'harlow-story': [563, 1000, 41169],
  'osa-cans': [1000, 667, 50610],
  'osa-peach': [1000, 1000, 78334],
  'pedalia-feed': [1000, 1000, 96683],
  'pedalia-logo': [600, 600, 15079],
  'pedalia-story': [563, 1000, 90199],
  'pedalia-street': [1000, 563, 79585],
  'tidewell-feed': [1000, 1000, 234992],
  'tidewell-poster': [667, 1000, 136343],
  'velmora-line': [1000, 800, 21656],
  'velmora-logo': [600, 600, 6300],
  'velmora-serum': [782, 1000, 20980],
};

/** Where `pnpm --filter api demo:upload` leaves them in Storage. */
export const imagePath = (name: string) => `demo/portfolio/${name}.jpg`;

export function findImage(name: string): StoredImage {
  const [width, height, sizeBytes] = IMAGES[name];
  return { path: imagePath(name), width, height, sizeBytes };
}
