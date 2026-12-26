import type { Usage } from '@trazzo/contracts';

const WARN_AT = 0.8;
const MEGA = 1024 * 1024;

export const megas = (bytes: number) => bytes / MEGA;

/** Time to say that there is little room left for files. */
export const isNearlyFull = ({ usedBytes, limitBytes }: Usage['storage']) =>
  usedBytes >= limitBytes * WARN_AT;
