'use server';

import {
  createProjectSchema,
  demoSchema,
  localeSchema,
  meSchema,
  projectSchema,
  type Locale,
  type NewProject,
} from '@trazzo/contracts';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect, unstable_rethrow } from 'next/navigation';
import { z } from 'zod';
import { api, ApiError } from './api';
import { env } from './env';
import {
  INVITATION_COOKIE,
  INVITATION_SECONDS,
  invitationTokenSchema,
} from './invitation';
import { readToken, sessionClient } from './session';

export type EnterError = 'busy' | 'failed';
export type CreateError = 'limit' | 'failed';
/** It worked, and the browser has to go there: see `useAnswer`. */
export type Going = { to: string };

/** Any of the two buttons of the login. */
export async function enter(
  _last: EnterError | Going | null,
  form: FormData,
): Promise<EnterError | Going> {
  const locale = localeSchema.catch('es').parse(form.get('locale'));
  let google: string;
  try {
    if (form.get('method') === 'demo') return { to: await startDemo(locale) };
    google = await askGoogle(form.get('invitation'));
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) return 'busy';
    console.error(error);
    return 'failed';
  }
  redirect(google);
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

/** If it works, the answer is the way to the new project. */
export async function createProject(
  workspaceId: string,
  _last: CreateError | Going | null,
  project: NewProject,
): Promise<CreateError | Going> {
  let id: string;
  try {
    const body = createProjectSchema.parse(project);
    const path = `/workspaces/${z.uuid().parse(workspaceId)}/projects`;
    ({ id } = await api(path, projectSchema, { method: 'POST', body }));
  } catch (error) {
    // It also throws to send someone without a session to the login.
    unstable_rethrow(error);
    if (error instanceof ApiError && error.code === 'plan.projects_limit')
      return 'limit';
    console.error(error);
    return 'failed';
  }
  // The sidebar shows it too.
  revalidatePath('/', 'layout');
  return { to: `/w/${workspaceId}/projects/${id}` };
}

async function askGoogle(invitation: unknown) {
  const token = invitationTokenSchema.safeParse(invitation);
  const store = await cookies();
  // The callback has one address, so what to do next goes in a cookie.
  if (token.success)
    store.set(INVITATION_COOKIE, token.data, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env().WEB_URL.startsWith('https:'),
      maxAge: INVITATION_SECONDS,
    });
  else store.delete(INVITATION_COOKIE);
  const { auth } = await sessionClient();
  const { data, error } = await auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${env().WEB_URL}/auth/callback`,
      // An invitation is for one email: they choose which account.
      queryParams: token.success ? { prompt: 'select_account' } : undefined,
    },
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
