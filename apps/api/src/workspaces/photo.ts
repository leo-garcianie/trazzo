import { randomUUID } from 'node:crypto';
import { sql } from 'kysely';

/** It changes with every photo, so a browser can keep the one it has. */
export const newPhotoPath = (profileId: string) =>
  `people/${profileId}/${randomUUID()}`;

/** Which photo someone has: the last part of its path. */
export const photoOf = (column: string) =>
  sql<string | null>`split_part(${sql.ref(column)}, '/', 3)`;
