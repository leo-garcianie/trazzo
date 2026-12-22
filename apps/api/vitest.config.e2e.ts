import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    globalSetup: './test/database.ts',
    hookTimeout: 60_000,
    // Valid but useless: the tests bring their own keys and database.
    env: {
      SUPABASE_URL: 'https://test.supabase.co',
      DATABASE_URL: 'postgresql://trazzo_api@localhost:1/none',
      SHARE_LINK_SECRET: 'only-for-tests-only-for-tests-only',
    },
    root: './',
    include: ['**/*.e2e-spec.ts'],
  },
});
