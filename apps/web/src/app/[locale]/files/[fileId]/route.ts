import { NextResponse } from 'next/server';
import { getFileUrl } from '@/server/api';

/**
 * Opens a file. The address of a file lasts a while, so it is asked for when
 * someone opens it and not when the page is made.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<'/[locale]/files/[fileId]'>,
) {
  const url = await getFileUrl(encodeURIComponent((await params).fileId));
  if (!url) return new NextResponse(null, { status: 503 });
  return NextResponse.redirect(url, {
    headers: { 'cache-control': 'no-store' },
  });
}
