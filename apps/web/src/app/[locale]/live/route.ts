import { NextResponse } from 'next/server';
import type { LiveAccess } from '@/browser/live';
import { env } from '@/server/env';
import { readSession } from '@/server/session';

/**
 * What a page needs to listen to Supabase. It is the only part of the session
 * that page code gets: it lasts an hour at most, and cannot renew itself.
 */
export async function GET() {
  const session = await readSession();
  if (!session?.expires_at) return new NextResponse(null, { status: 401 });
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = env();
  return NextResponse.json<LiveAccess>(
    {
      url: SUPABASE_URL,
      key: SUPABASE_PUBLISHABLE_KEY,
      token: session.access_token,
      expiresAt: session.expires_at * 1000,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
