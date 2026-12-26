import { readdir, readFile } from 'node:fs/promises';
import { SupabaseStorage } from '../files/file-storage.js';

// Takes the images of the demo to Storage. Once is enough; again is fine.
const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are missing');
}
const storage = new SupabaseStorage(SUPABASE_URL, SUPABASE_SECRET_KEY);
const files = await readdir('portfolio');
const images = files.filter((name) => name.endsWith('.jpg'));
for (const name of images) {
  const data = await readFile(`portfolio/${name}`);
  await storage.put(`demo/portfolio/${name}`, data, 'image/jpeg');
}
console.log(`${images.length} images uploaded`);
