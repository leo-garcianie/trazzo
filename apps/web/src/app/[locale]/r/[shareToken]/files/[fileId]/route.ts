import { NextResponse } from 'next/server';
import { getFileUrl } from '@/server/api';

/** Opens a file with the link of a client: see /files. */
export async function GET(
  _request: Request,
  { params }: RouteContext<'/[locale]/r/[shareToken]/files/[fileId]'>,
) {
  const { shareToken, fileId } = await params;
  const url = await getFileUrl(encodeURIComponent(fileId), shareToken);
  if (!url) return new NextResponse(null, { status: 503 });
  return NextResponse.redirect(url, {
    headers: { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' },
  });
}
