import type { Editor } from '@tiptap/core';
import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition, type SubmitEvent } from 'react';
import { upload } from '@/browser/upload';
import { Button } from '@/components/button/button';
import { Dialog } from '@/components/dialog/dialog';
import styles from '@/components/dialog/dialog.module.css';
import { whatIsWrong } from '@/files/pick-file';

export type Place = { workspaceId: string; projectId: string };

export function ImageDialog({
  editor,
  place,
  onClose,
}: {
  editor: Editor;
  /** Where its file is kept. */
  place: Place;
  onClose: () => void;
}) {
  const t = useTranslations('editor');
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<'badImage' | 'imageFailed' | null>(
    null,
  );
  const [pending, start] = useTransition();

  function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return setProblem('badImage');
    const alt = (new FormData(event.currentTarget).get('alt') as string).trim();
    start(async () => {
      const { data } = await upload(file, place, () => {});
      if (!data) return setProblem('imageFailed');
      // Closing gives the focus to the button, and writing goes on in the text.
      dialog.current?.close();
      const { id: fileId, width, height } = data;
      const attrs = { fileId, alt, width, height };
      editor.chain().focus().insertContent({ type: 'image', attrs }).run();
    });
  }

  return (
    <Dialog ref={dialog} title={t('tools.image')} onClose={onClose}>
      <form onSubmit={save}>
        <div className={styles.fields}>
          <input
            ref={input}
            type="file"
            accept="image/*"
            hidden
            onChange={({ target }) => {
              const chosen = target.files?.[0];
              // To be able to choose the same one again.
              target.value = '';
              if (!chosen) return;
              const isImage =
                chosen.type.startsWith('image/') && !whatIsWrong(chosen);
              setProblem(isImage ? null : 'badImage');
              if (isImage) setFile(chosen);
            }}
          />
          <div className={styles.wide}>
            <Button variant="secondary" onClick={() => input.current?.click()}>
              {t('chooseImage')}
            </Button>{' '}
            {file?.name}
          </div>
          <label className={styles.wide}>
            {t('imageAlt')}
            <input name="alt" maxLength={300} className={styles.input} />
          </label>
        </div>
        {problem && !pending && (
          <p role="alert" className={styles.error}>
            {t(problem)}
          </p>
        )}
        <footer className={styles.footer}>
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            {t('cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {t(pending ? 'sendingImage' : 'insertImage')}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
