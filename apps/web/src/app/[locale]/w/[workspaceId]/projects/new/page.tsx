import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { createProject } from '@/server/actions';
import { getWorkspace } from '@/server/api';
import { NewProjectForm } from './new-project-form';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('newProject');
  return { title: t('title') };
}

export default async function NewProjectPage({
  params,
}: PageProps<'/[locale]/w/[workspaceId]/projects/new'>) {
  const { workspaceId } = await params;
  const { workspace } = await getWorkspace(workspaceId);
  if (workspace.role === 'viewer') notFound();
  const { newProject, cover } = await getMessages();
  return (
    <NextIntlClientProvider messages={{ newProject, cover }}>
      <NewProjectForm
        workspaceId={workspaceId}
        create={createProject.bind(null, workspaceId)}
        back={`/w/${workspaceId}`}
      />
    </NextIntlClientProvider>
  );
}
