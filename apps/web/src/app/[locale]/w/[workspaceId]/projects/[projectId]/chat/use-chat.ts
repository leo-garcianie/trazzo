import {
  aiMessagesPageSchema,
  chatEventSchema,
  conversationSchema,
  errorSchema,
  type AiMessage,
  type Ask,
} from '@trazzo/contracts';
import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useState } from 'react';
import { toAiError, type AiError } from '@/ai/ai-error';
import { ask as askApi, send } from '@/browser/api';
import { readEvents } from '@/browser/read-events';

/** How often to look for an answer that is being written somewhere else. */
const LOOK_EVERY = 2000;

/** A conversation, and what can be done in it. */
export function useChat(initial: {
  projectId: string;
  projectHref: string;
  conversationId: string | null;
  messages: AiMessage[];
  before: string | null;
  credits: number;
  onCreated: (id: string) => void;
}) {
  const { projectId, projectHref, conversationId, onCreated } = initial;
  const router = useRouter();
  const [messages, setMessages] = useState(initial.messages);
  const [before, setBefore] = useState(initial.before);
  const [credits, setCredits] = useState(initial.credits);
  const [error, setError] = useState<AiError | null>(null);
  // From when they ask until it ends, or the connection breaks.
  const [asking, setAsking] = useState(false);
  const last = messages.at(-1);
  const writing = last?.status === 'streaming';

  /** False if it did not even start: what they wrote has to stay. */
  async function ask(what: Ask): Promise<boolean> {
    setError(null);
    setAsking(true);
    let started = false;
    try {
      const id = conversationId ?? (await create());
      const response = await fetch(`/api/v1/conversations/${id}/messages`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(what),
      });
      if (!response.ok) {
        const { code, details } = errorSchema.parse(await response.json());
        setError(toAiError(code, details));
        return false;
      }
      for await (const data of readEvents(response.body!)) {
        const event = chatEventSchema.parse(data);
        if (event.type === 'start') {
          started = true;
          const { question, answer } = event;
          setMessages((now) => [
            // Resuming, it is the last one again.
            ...now.filter(({ id }) => id !== answer.id),
            ...(question ? [question] : []),
            answer,
          ]);
          if (id !== conversationId) open(id);
        } else if (event.type === 'text') {
          setMessages((now) => write(now, event.text));
        } else {
          setMessages((now) => replaceLast(now, event.answer));
          setCredits(event.credits.left);
          if (event.error) setError(toAiError(event.error));
        }
      }
    } catch {
      // Once it started it is finished anyway, and `look` finds it.
      if (!started) setError(toAiError('unknown'));
    } finally {
      setAsking(false);
    }
    return started;
  }

  async function create() {
    const path = `/projects/${projectId}/conversations`;
    const { data, error } = await askApi('POST', path, conversationSchema);
    if (!data) throw new Error(error);
    return data.id;
  }

  /** Its address, so it can be opened again. */
  function open(id: string) {
    onCreated(id);
    const href = `${projectHref}/chat?conversation=${id}`;
    window.history.replaceState(null, '', href);
    router.refresh();
  }

  const read = (query: string) =>
    askApi(
      'GET',
      `/conversations/${conversationId}/messages?${query}`,
      aiMessagesPageSchema,
    );

  async function readBefore() {
    const query = new URLSearchParams({ cursor: before! });
    const { data } = await read(query.toString());
    if (!data) return setError(toAiError('unknown'));
    setMessages((now) => [...data.items.toReversed(), ...now]);
    setBefore(data.nextCursor);
  }

  const look = useEffectEvent(async () => {
    const { data } = await read('limit=1');
    const answer = data?.items[0];
    if (answer) setMessages((now) => replaceLast(now, answer));
  });
  // They left while it was answering, or the connection broke.
  const alone = writing && !asking;
  useEffect(() => {
    if (!alone) return;
    const timer = setInterval(() => void look(), LOOK_EVERY);
    return () => clearInterval(timer);
  }, [alone]);

  async function stop() {
    const error = await send('POST', `/messages/${last!.id}/stop`);
    if (error) setError(toAiError(error));
  }

  return {
    messages,
    before,
    credits,
    error,
    writing,
    busy: asking || writing,
    ask,
    stop,
    readBefore,
  };
}

const write = (messages: AiMessage[], text: string) => {
  const last = messages.at(-1)!;
  return replaceLast(messages, { ...last, content: last.content + text });
};

const replaceLast = (messages: AiMessage[], answer: AiMessage) =>
  messages.map((one) => (one.id === answer.id ? answer : one));
