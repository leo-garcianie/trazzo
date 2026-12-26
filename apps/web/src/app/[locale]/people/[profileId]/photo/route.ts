import { NextResponse } from 'next/server';
import { getPhotoUrl } from '@/server/api';

/** Its address says which photo it is, so the browser can keep it a while. */
export async function GET(
  _request: Request,
  { params }: RouteContext<'/[locale]/people/[profileId]/photo'>,
) {
  const url = await getPhotoUrl(encodeURIComponent((await params).profileId));
  if (!url) return new NextResponse(null, { status: 503 });
  return NextResponse.redirect(url, {
    // Less than the hour that the address it goes to lasts.
    headers: { 'cache-control': 'private, max-age=1800' },
  });
}
