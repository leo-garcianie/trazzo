import { envSchema } from './env.js';

const required = {
  SUPABASE_URL: 'https://example.supabase.co/',
  DATABASE_URL: 'postgresql://trazzo_api@localhost:5432/postgres',
  SHARE_LINK_SECRET: 'x'.repeat(32),
};

describe('envSchema', () => {
  it('uses port 3001 by default', () => {
    expect(envSchema.parse(required).PORT).toBe(3001);
  });

  it('removes the trailing slash of the Supabase address', () => {
    expect(envSchema.parse(required).SUPABASE_URL).toBe(
      'https://example.supabase.co',
    );
  });

  it('takes a blank variable as a missing one', () => {
    const blank = { PORT: '', STRIPE_SECRET_KEY: '', ANTHROPIC_API_KEY: '' };
    const env = envSchema.parse({ ...required, ...blank });
    expect(env.PORT).toBe(3001);
    expect(env.STRIPE_SECRET_KEY).toBeUndefined();
  });

  it.each([
    ['a port that is not a number', { ...required, PORT: 'abc' }],
    ['a missing database', { ...required, DATABASE_URL: undefined }],
    ['a blank database', { ...required, DATABASE_URL: '' }],
    ['a short secret', { ...required, SHARE_LINK_SECRET: 'short' }],
    ['another kind of database', { ...required, DATABASE_URL: 'mysql://x' }],
  ])('rejects %s', (_, env) => {
    expect(envSchema.safeParse(env).success).toBe(false);
  });
});
