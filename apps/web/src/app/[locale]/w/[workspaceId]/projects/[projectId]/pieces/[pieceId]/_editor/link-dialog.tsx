import type { Editor } from '@tiptap/core';
import { useTranslations } from 'next-intl';
import { useRef, useState, type SubmitEvent } from 'react';
import { Button } from '@/components/button/button';
import { Dialog } from '@/components/dialog/dialog';
import styles from '@/components/dialog/dialog.module.css';
import { isAddress } from './extensions';

/** People write "trazzo.app", not "https://trazzo.app". */
function complete(text: string) {
  if (isAddress(text)) return text;
  if (/^[^\s/:]+@[^\s/:]+$/.test(text)) return `mailto:${text}`;
  return /^[^\s:/]+\.[^\s]+$/.test(text) ? `https://${text}` : null;
}

export function LinkDialog({
  editor,
  onClose,
}: {
  editor: Editor;
  onClose: () => void;
}) {
  const t = useTranslations('editor');
  const dialog = useRef<HTMLDialogElement>(null);
  const [current] = useState(
    () => (editor.getAttributes('link').href as string | undefined) ?? '',
  );
  const [wrong, setWrong] = useState(false);
  // Closing gives the focus to the button, and writing goes on in the text.
  const chain = () => {
    dialog.current?.close();
    return editor.chain().focus().extendMarkRange('link');
  };

  function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = new FormData(event.currentTarget).get('href') as string;
    const href = complete(text.trim());
    setWrong(!href);
    if (!href) return;
    if (editor.state.selection.empty && !current) {
      const marks = [{ type: 'link', attrs: { href } }];
      chain().insertContent({ type: 'text', text: text.trim(), marks }).run();
    } else chain().setLink({ href }).run();
  }

  return (
    <Dialog ref={dialog} title={t('tools.link')} onClose={onClose}>
      <form onSubmit={save} noValidate>
        <div className={styles.fields}>
          <label className={styles.wide}>
            {t('address')}
            <input
              name="href"
              type="url"
              defaultValue={current}
              aria-invalid={wrong}
              className={styles.input}
            />
          </label>
        </div>
        {wrong && (
          <p role="alert" className={styles.error}>
            {t('wrongAddress')}
          </p>
        )}
        <footer className={styles.footer}>
          {current && (
            <Button
              variant="secondary"
              onClick={() => chain().unsetLink().run()}
            >
              {t('unlink')}
            </Button>
          )}
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            {t('cancel')}
          </Button>
          <Button type="submit">{t('saveLink')}</Button>
        </footer>
      </form>
    </Dialog>
  );
}
