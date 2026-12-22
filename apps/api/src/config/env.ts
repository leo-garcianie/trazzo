import { z } from 'zod';

export const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  SUPABASE_URL: z.url().transform((url) => url.replace(/\/$/, '')),
  // Signs in as trazzo_api, which can read nothing until it takes a role.
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  // For the files. Without it everything else works.
  SUPABASE_SECRET_KEY: z.string().optional(),
  // Signs the client links. Changing it breaks the ones already sent.
  SHARE_LINK_SECRET: z.string().min(32),
  // For Trazzo IA. Without it everything else works.
  ANTHROPIC_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  // The most the whole app can spend on AI in a day.
  AI_DAILY_BUDGET_USD: z.coerce.number().min(0).default(2),
  // Certificate Supabase signs its database servers with, in PEM format.
  DATABASE_CA_CERT: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;
