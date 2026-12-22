import { readFile } from 'node:fs/promises';
import { SupabaseStorage } from '../files/file-storage.js';
import { imagePath, IMAGES, type ImageName } from './content.js';

// Takes the images of the demo to Storage. Once is enough; again is fine.
const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are missing');
}
const storage = new SupabaseStorage(SUPABASE_URL, SUPABASE_SECRET_KEY);
const paths = new Set(
  (Object.keys(IMAGES) as ImageName[]).flatMap((name) => [
    imagePath(name, 'es'),
    imagePath(name, 'en'),
  ]),
);
for (const path of paths) {
  await storage.put(path, await readFile(path), 'image/png');
}
console.log(`${paths.size} images uploaded`);
