import { envSchema } from './env.js';

describe('envSchema', () => {
  it('uses port 3001 by default', () => {
    expect(envSchema.parse({})).toEqual({ PORT: 3001 });
  });

  it('rejects a port that is not a number', () => {
    expect(envSchema.safeParse({ PORT: 'abc' }).success).toBe(false);
  });
});
