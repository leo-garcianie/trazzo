import { existsSync, readFileSync } from 'node:fs';
import { ConfigService } from '@nestjs/config';
import { Kysely, PostgresDialect } from 'kysely';
import { envSchema, type Env } from '../config/env.js';
import { connectionOptions, createPool } from '../database/connection.js';
import { DatabaseService } from '../database/database.service.js';
import type { Database } from '../database/schema.js';
import { SupabaseStorage } from '../files/file-storage.js';
import { newPhotoPath } from '../workspaces/photo.js';
import { fillWorkspace, type StoredImage } from './fill-workspace.js';
import { PORTFOLIO } from './portfolio-content.js';

/**
 * Creates the workspace of the portfolio, which does not expire. With
 * --replace it deletes the one there was, with everything changed in it.
 */
const OWNER_ID = 'f0110000-0000-4000-8000-000000000000';

const env = envSchema.parse(process.env);
if (!env.SUPABASE_SECRET_KEY) throw new Error('SUPABASE_SECRET_KEY is missing');
const storage = new SupabaseStorage(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY);
const pool = createPool(connectionOptions(new ConfigService<Env, true>(env)));
const database = new DatabaseService(
  new Kysely<Database>({ dialect: new PostgresDialect({ pool }) }),
);

/** A JPEG is a list of blocks. The one of the frame, C0 to C2, has the size. */
function jpegSize(data: Buffer) {
  let at = 2;
  while (data[at + 1] < 0xc0 || data[at + 1] > 0xc2)
    at += 2 + data.readUInt16BE(at + 2);
  return {
    height: data.readUInt16BE(at + 5),
    width: data.readUInt16BE(at + 7),
  };
}

const images = new Map<string, StoredImage>();
const missing: string[] = [];
const names = [
  ...Object.values(PORTFOLIO.kits).map(({ logo }) => logo),
  ...PORTFOLIO.projects.flatMap(({ pieces }) =>
    pieces.flatMap(({ assets }) => assets?.map(({ image }) => image)),
  ),
].filter((name) => name !== undefined);
for (const name of new Set(names)) {
  const file = `portfolio/${name}.jpg`;
  if (!existsSync(file)) {
    missing.push(name);
    continue;
  }
  const data = readFileSync(file);
  // What is in demo/ stays in Storage when a workspace is deleted.
  const path = `demo/${file}`;
  await storage.put(path, data, 'image/jpeg');
  images.set(name, { path, ...jpegSize(data), sizeBytes: data.length });
}

// Their photos, which are of each person and not of the workspace.
const photos = new Map<string, string>();
const people = {
  maya: { id: OWNER_ID, job: PORTFOLIO.owner.job },
  ...PORTFOLIO.team,
};
for (const [key, { id }] of Object.entries(people)) {
  const file = `portfolio/person-${key}.jpg`;
  if (!existsSync(file)) {
    missing.push(`person-${key}`);
    continue;
  }
  const path = newPhotoPath(id);
  await storage.put(path, readFileSync(file), 'image/jpeg');
  photos.set(id, path);
}

try {
  const { workspaceId } = await database.actAs(
    { role: 'app_service' },
    async (tx) => {
      const mine = await tx
        .selectFrom('app.workspaces')
        .where('created_by', '=', OWNER_ID)
        .where('name', '=', PORTFOLIO.workspace as string)
        .select('id')
        .execute();
      if (mine.length > 0) {
        if (!process.argv.includes('--replace'))
          throw new Error('It is already there. Use --replace to start again');
        await tx
          .deleteFrom('app.workspaces')
          .where(
            'id',
            'in',
            mine.map(({ id }) => id),
          )
          .execute();
      }
      const filled = await fillWorkspace(tx, {
        ownerId: OWNER_ID,
        locale: 'en',
        content: PORTFOLIO,
        image: (name) => images.get(name) ?? null,
        expires: false,
      });
      // They may be there from another time.
      for (const { id, job } of Object.values(people)) {
        await tx
          .updateTable('app.profiles')
          .set({ job_title: job as string, avatar_path: photos.get(id) })
          .where('id', '=', id)
          .execute();
      }
      return filled;
    },
  );
  console.log(`Workspace ${workspaceId}, with ${images.size} images`);
  if (missing.length > 0) console.log(`Missing: ${missing.join(', ')}`);
} finally {
  await database.onApplicationShutdown();
}
