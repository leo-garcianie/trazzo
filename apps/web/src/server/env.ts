import 'server-only';
import { z } from 'zod';

const envSchema = z.object({
  // Where people open the web: Google sends them back here.
  WEB_URL: z.url().default('http://localhost:3000'),
  API_URL: z.url().default('http://localhost:3001'),
  // Without accounts: whoever arrives goes straight to their own demo.
  DEMO_ONLY: z.stringbool().default(false),
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

/** Read when it is used, so the build does not need it. */
export const env = () => envSchema.parse(process.env);
/** Without the last slash, because every path starts with one. */
export const apiUrl = () =>
  envSchema.shape.API_URL.parse(process.env.API_URL).replace(/\/+$/, '');
