import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages as getTexts, getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icon/icon';
import {
  getChatMessages,
  getConversations,
  getProject,
  getUsage,
  getWorkspace,
} from '@/server/api';
import { ChatSession } from './chat-session';
import styles from './chat.module.css';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('ai'))('title') };
}

export default async function ChatPage({
  params,
  searchParams,
}: PageProps<'/[locale]/w/[workspaceId]/projects/[projectId]/chat'>) {
  const { workspaceId, projectId } = await params;
  const { conversation } = await searchParams;
  const id = typeof conversation === 'string' ? conversation : null;
  const { workspace } = await getWorkspace(workspaceId);
  // Trazzo IA is for those who can change things.
  if (workspace.role === 'viewer') notFound();
  const [project, conversations, messages, usage] = await Promise.all([
    getProject(projectId),
    getConversations(projectId),
    id ? getChatMessages(encodeURIComponent(id)) : null,
    getUsage(workspaceId),
  ]);
  if (project.workspaceId !== workspaceId) notFound();
  if (id && !conversations.some((one) => one.id === id)) notFound();
  const { ai, piece } = await getTexts();
  const href = `/w/${workspaceId}/projects/${projectId}`;
  return (
    <div className={styles.page}>
      <Link href={href} className={styles.back}>
        <Icon name="back" />
        {project.name}
      </Link>
      <NextIntlClientProvider messages={{ ai, piece }}>
        <ChatSession
          projectHref={href}
          projectId={projectId}
          conversationId={id}
          conversations={conversations}
          messages={messages?.items.toReversed() ?? []}
          before={messages?.nextCursor ?? null}
          credits={usage.credits.left}
          locale={project.contentLocale}
          canAsk={project.state === 'active'}
        />
      </NextIntlClientProvider>
    </div>
  );
}
