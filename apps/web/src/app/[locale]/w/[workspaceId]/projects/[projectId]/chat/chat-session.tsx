'use client';

import type { Conversation } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { Chat, type ChatProps } from './chat';
import styles from './chat.module.css';

/** The conversations of a person about a project, and the open one. */
export function ChatSession({
  conversationId,
  conversations,
  ...chat
}: Omit<ChatProps, 'onCreated'> & { conversations: Conversation[] }) {
  const t = useTranslations('ai');
  const [open, setOpen] = useState({
    asked: conversationId,
    id: conversationId,
    turn: 0,
  });
  // A new conversation gets its address while it answers: that is still the
  // same one. Any other change of address opens another.
  if (conversationId !== open.asked)
    setOpen({
      asked: conversationId,
      id: conversationId,
      turn: conversationId === open.id ? open.turn : open.turn + 1,
    });
  const href = `${chat.projectHref}/chat`;
  return (
    <div className={styles.columns}>
      <nav aria-label={t('conversations')} className={styles.conversations}>
        <Link
          href={href}
          aria-current={open.id === null ? 'page' : undefined}
          className={styles.conversation}
        >
          {t('new')}
        </Link>
        {conversations
          .filter(({ title }) => title)
          .map(({ id, title }) => (
            <Link
              key={id}
              href={`${href}?conversation=${id}`}
              aria-current={id === open.id ? 'page' : undefined}
              className={styles.conversation}
            >
              {title}
            </Link>
          ))}
      </nav>
      <Chat
        key={open.turn}
        {...chat}
        conversationId={open.id}
        onCreated={(id) => setOpen({ ...open, id })}
      />
    </div>
  );
}
