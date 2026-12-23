import { EditorContent, useEditor } from '@tiptap/react';
import type { Document, DocumentContent } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { Button } from '@/components/button/button';
import documentStyles from '@/components/document-view/document-view.module.css';
import { useMoment } from '@/projects/use-moment';
import styles from './editor.module.css';
import { createExtensions } from './extensions';
import type { Place } from './image-dialog';
import { Toolbar } from './toolbar';
import { useTurn } from './use-turn';

export default function TextEditor({
  document,
  place,
  timezone,
  onSaved,
  onClose,
}: {
  /** As it was when they took the turn. */
  document: Document;
  place: Place;
  timezone: string;
  onSaved: () => void;
  onClose: () => void;
}) {
  const t = useTranslations('editor');
  const moment = useMoment(timezone);
  const { state, savedAt, turn } = useTurn(document, onSaved, onClose);
  const [finishing, start] = useTransition();
  const editor = useEditor({
    // This only exists in the browser: see text-section.tsx.
    immediatelyRender: true,
    extensions: createExtensions((text, done) =>
      t(done ? 'taskDone' : 'taskToDo', { text }),
    ),
    content: document.content,
    autofocus: 'start',
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': t('text'),
        class: `${documentStyles.document} ${styles.input}`,
      },
    },
    onUpdate: ({ editor }) =>
      turn.change(() => editor.getJSON() as DocumentContent),
  });
  const blocked = state === 'blocked';
  return (
    <div className={styles.editor}>
      <div className={styles.bar}>
        <Toolbar editor={editor} pieceId={document.pieceId} place={place} />
        <div className={styles.state}>
          <span>
            {state === 'saved'
              ? t('saved', { date: moment(savedAt) })
              : !blocked && t(state === 'failed' ? 'notSaved' : 'saving')}
          </span>
          <Button
            disabled={finishing}
            onClick={() =>
              start(async () => {
                if (await turn.finish()) onClose();
              })
            }
          >
            {t(blocked ? 'close' : 'finish')}
          </Button>
        </div>
      </div>
      {(blocked || state === 'failed') && (
        <p role="alert" className={styles.error}>
          {t(blocked ? 'blocked' : 'retrying')}
        </p>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
