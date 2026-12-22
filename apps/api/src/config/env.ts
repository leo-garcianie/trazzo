import { z } from 'zod';

const variables = z.object({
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
  // How many servers of ours a request goes through before this one.
  PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  // Where the website is, to come back to it from Stripe.
  WEB_URL: z
    .url()
    .default('http://localhost:3000')
    .transform((url) => url.replace(/\/$/, '')),
  // For the plans. This app never takes real money: only test keys fit.
  STRIPE_SECRET_KEY: z
    .string()
    .regex(/^(sk|rk)_test_/)
    .optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRICE_ID: z.string().optional(),
  // Certificate Supabase signs its database servers with, in PEM format.
  DATABASE_CA_CERT: z.string().optional(),
});

/** One left blank, as in .env.example, is the same as one that is missing. */
export const envSchema = z.preprocess(
  (env: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(env).filter(([, value]) => value !== '')),
  variables,
);

export type Env = z.infer<typeof envSchema>;
