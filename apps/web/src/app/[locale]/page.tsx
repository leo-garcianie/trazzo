import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { Notice } from '@/components/notice/notice';
import { getMe } from '@/server/api';
import { env } from '@/server/env';
import { CreateWorkspace } from '@/workspaces/create-workspace';

// It shows nothing: it only knows where to go once it knows who asks.
export const instant = false;

export default async function Home() {
  const { workspaces } = await getMe();
  if (workspaces.length > 0) redirect(`/w/${workspaces[0].id}`);
  if (env().DEMO_ONLY) redirect('/demo');
  // Whoever left all of them.
  const { createWorkspace } = await getMessages();
  return (
    <Notice title={createWorkspace.title} text={createWorkspace.text}>
      <NextIntlClientProvider messages={{ createWorkspace }}>
        <CreateWorkspace />
      </NextIntlClientProvider>
    </Notice>
  );
}
