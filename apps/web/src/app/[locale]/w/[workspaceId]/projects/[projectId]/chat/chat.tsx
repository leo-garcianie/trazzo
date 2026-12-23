import type { AiMessage, Locale } from '@trazzo/contracts';
import { useLocale, useTranslations } from 'next-intl';
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type SubmitEvent,
} from 'react';
import { needsExample } from '@/ai/ai-error';
import { AiProblem } from '@/ai/ai-problem';
import { Button } from '@/components/button/button';
import { formatNumber } from '@/i18n/numbers';
import { Answer } from './answer';
import { Formatted } from './formatted';
import { useChat } from './use-chat';
import styles from './chat.module.css';

export type ChatProps = {
  projectHref: string;
  projectId: string;
  /** Null until the first question. */
  conversationId: string | null;
  messages: AiMessage[];
  /** Where the older ones are, if there are more. */
  before: string | null;
  credits: number;
  /** The one of the project. */
  locale: Locale;
  canAsk: boolean;
  onCreated: (id: string) => void;
};

export function Chat({ canAsk, locale, ...props }: ChatProps) {
  const t = useTranslations('ai');
  const pageLocale = useLocale();
  const chat = useChat(props);
  const { messages, error, writing, busy } = chat;
  const form = useRef<HTMLFormElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const follows = useRef(true);
  const [language, setLanguage] = useState(locale);

  // Follows what it writes, unless they went up to read.
  useEffect(() => {
    const observer = new IntersectionObserver(([{ isIntersecting }]) => {
      follows.current = isIntersecting;
    });
    observer.observe(end.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (follows.current && messages.length > 0)
      end.current!.scrollIntoView({ block: 'end' });
  }, [messages]);

  async function ask(text: string) {
    follows.current = true;
    return chat.ask({ text, locale: language });
  }
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const box = event.currentTarget.elements.namedItem(
      'text',
    ) as HTMLTextAreaElement;
    const text = box.value.trim();
    if (!text || busy) return;
    box.value = '';
    void ask(text).then((started) => {
      if (!started && !box.value) box.value = text;
    });
  }
  function press(event: KeyboardEvent) {
    const { key, shiftKey, nativeEvent } = event;
    // Enter also chooses a word in some keyboards.
    if (key !== 'Enter' || shiftKey || nativeEvent.isComposing) return;
    event.preventDefault();
    form.current!.requestSubmit();
  }

  return (
    <div className={styles.chat}>
      <h1 className={styles.title}>{t('title')}</h1>
      {chat.before && (
        <Button variant="secondary" onClick={() => void chat.readBefore()}>
          {t('older')}
        </Button>
      )}
      {messages.length === 0 && (
        <div className={styles.start}>
          <p>{t('intro')}</p>
          {canAsk && (
            <ul className={styles.ideas}>
              {(['plan', 'missing', 'post'] as const).map((idea) => (
                <li key={idea}>
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() => void ask(t(`ideas.${idea}`))}
                  >
                    {t(`ideas.${idea}`)}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <ol className={styles.messages}>
        {messages.map((message) => (
          <li key={message.id}>
            {message.role === 'user' ? (
              <p className={styles.question}>
                <span className="visually-hidden">{t('you')}</span>
                {message.content}
              </p>
            ) : (
              <Answer
                message={message}
                projectHref={props.projectHref}
                projectId={props.projectId}
                canAdd={canAsk}
              />
            )}
          </li>
        ))}
      </ol>
      {canAsk && isCut(messages.at(-1)) && !busy && (
        <Button
          variant="secondary"
          onClick={() => void chat.ask({ resume: true, locale: language })}
        >
          {t('resume')}
        </Button>
      )}
      {error && <AiProblem error={error} />}
      {error && needsExample(error) && (
        <section aria-labelledby="example" className={styles.example}>
          <h2 id="example">{t('example.title')}</h2>
          <p className={styles.question}>{t('ideas.plan')}</p>
          <Formatted text={t('example.answer')} />
        </section>
      )}
      <p role="status" className={writing ? styles.writing : 'visually-hidden'}>
        {busy ? t('writing') : messages.length > 0 && t('ready')}
      </p>
      <div ref={end} className={styles.end} />
      {canAsk ? (
        <form
          ref={form}
          onSubmit={submit}
          onKeyDown={({ key }) => {
            if (key === 'Escape' && writing) void chat.stop();
          }}
          className={styles.form}
        >
          <textarea
            name="text"
            aria-label={t('question')}
            placeholder={t('placeholder')}
            rows={2}
            maxLength={8000}
            required
            onKeyDown={press}
            className={styles.input}
          />
          <div className={styles.controls}>
            <label className={styles.language}>
              {t('writesIn')}
              <select
                value={language}
                onChange={({ target }) => setLanguage(target.value as Locale)}
              >
                <option value="es">{t('es')}</option>
                <option value="en">{t('en')}</option>
              </select>
            </label>
            <span className={styles.credits}>
              {t('credits', {
                count: chat.credits,
                amount: formatNumber(pageLocale, chat.credits),
              })}
            </span>
            {writing ? (
              <Button variant="secondary" onClick={() => void chat.stop()}>
                {t('stop')}
              </Button>
            ) : (
              <Button type="submit" disabled={busy}>
                {t('send')}
              </Button>
            )}
          </div>
        </form>
      ) : (
        <p className={styles.start}>{t('archived')}</p>
      )}
    </div>
  );
}

const isCut = (message?: AiMessage) =>
  message?.status === 'stopped' || message?.status === 'failed';
