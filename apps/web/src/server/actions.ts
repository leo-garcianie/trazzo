'use server';

import {
  demoSchema,
  localeSchema,
  meSchema,
  type Locale,
} from '@trazzo/contracts';
import { redirect } from 'next/navigation';
import { api, ApiError } from './api';
import { env } from './env';
import { readToken, sessionClient } from './session';

export type EnterError = 'busy' | 'failed';

/** Any of the two buttons of the login. If it works, it goes elsewhere. */
export async function enter(
  _last: EnterError | null,
  form: FormData,
): Promise<EnterError> {
  const locale = localeSchema.catch('es').parse(form.get('locale'));
  let next: string;
  try {
    next =
      form.get('method') === 'demo'
        ? await startDemo(locale)
        : await askGoogle();
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) return 'busy';
    console.error(error);
    return 'failed';
  }
  redirect(next);
}

export async function leave() {
  const { auth } = await sessionClient();
  // Only here: other computers stay in.
  await auth.signOut({ scope: 'local' });
  redirect('/login');
}

/** In the account, so it is the same in any computer. */
export async function saveLanguage(locale: Locale) {
  await api('/me', meSchema, { method: 'PATCH', body: { locale } });
}

async function askGoogle() {
  const { auth } = await sessionClient();
  const { data, error } = await auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${env().WEB_URL}/auth/callback` },
  });
  if (error) throw error;
  return data.url;
}

async function startDemo(locale: string) {
  const { auth } = await sessionClient();
  // Whoever comes back finds their demo as they left it.
  // It asks Supabase, because the accounts of old demos are deleted.
  const { data: current } = await auth.getUser();
  let token = current.user?.is_anonymous ? await readToken() : null;
  if (!token) {
    const { data, error } = await auth.signInAnonymously({
      options: { data: { locale } },
    });
    if (error) throw error;
    token = data.session!.access_token;
  }
  const body = { locale };
  const demo = await api('/demo', demoSchema, { method: 'POST', body, token });
  return `/w/${demo.workspaceId}`;
}
