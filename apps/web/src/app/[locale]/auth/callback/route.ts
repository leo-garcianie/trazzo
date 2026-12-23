import { localeSchema, meSchema } from '@trazzo/contracts';
import { NextResponse, type NextRequest } from 'next/server';
import { LOCALE_COOKIE, LOCALE_SECONDS } from '@/i18n/routing';
import { api } from '@/server/api';
import { env } from '@/server/env';
import { INVITATION_COOKIE, invitationTokenSchema } from '@/server/invitation';
import { sessionClient } from '@/server/session';

const JUST_NOW = 60_000;

/** Where Google sends people back. */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<'/[locale]/auth/callback'>,
) {
  const { WEB_URL } = env();
  const code = request.nextUrl.searchParams.get('code');
  // Without a code, they said no to Google.
  if (!code) return NextResponse.redirect(`${WEB_URL}/login`);

  const { auth } = await sessionClient();
  const { data, error } = await auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(`${WEB_URL}/login?failed`);

  const token = data.session.access_token;
  let { profile } = await api('/me', meSchema, { token });
  // A new account keeps the language they were reading. Later, the one of
  // the account is what counts, in any computer.
  if (Date.now() - Date.parse(data.user.created_at) < JUST_NOW) {
    const locale = localeSchema.parse((await params).locale);
    const body = { locale };
    ({ profile } = await api('/me', meSchema, {
      method: 'PATCH',
      body,
      token,
    }));
  }
  const invitation = invitationTokenSchema.safeParse(
    request.cookies.get(INVITATION_COOKIE)?.value,
  );
  const response = NextResponse.redirect(
    invitation.success
      ? `${WEB_URL}/invitations/accept?token=${invitation.data}`
      : WEB_URL,
  );
  response.cookies.delete(INVITATION_COOKIE);
  response.cookies.set(LOCALE_COOKIE, profile.locale, {
    maxAge: LOCALE_SECONDS,
    sameSite: 'lax',
  });
  return response;
}
