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
    // Less than the hour that the address it goes to lasts. What a file has
    // never changes, so pages seen before open with their images.
    headers: { 'cache-control': 'private, max-age=1800' },
  });
}
