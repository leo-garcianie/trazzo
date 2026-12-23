// The app reads these as soon as it is imported: serve.ts imports this first.
export const API_PORT = 3101;
export const AUTH_PORT = 3102;
export const AUTH_URL = `http://localhost:${AUTH_PORT}`;

Object.assign(process.env, {
  SUPABASE_URL: AUTH_URL,
  // Valid but useless: the database is in memory.
  DATABASE_URL: 'postgresql://trazzo_api@localhost:1/none',
  SHARE_LINK_SECRET: 'only-for-tests-only-for-tests-only',
  WEB_URL: 'http://localhost:3100',
  // The web is in front, and says who asks.
  PROXY_HOPS: '1',
});
