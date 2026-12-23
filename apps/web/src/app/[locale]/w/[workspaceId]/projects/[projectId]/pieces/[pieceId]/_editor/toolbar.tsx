import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import { useTranslations } from 'next-intl';
import { useState, type ComponentProps } from 'react';
import { Icon } from '@/components/icon/icon';
import { Menu } from '@/components/menu/menu';
import { Select } from '@/components/select/select';
import { ImageDialog, type Place } from './image-dialog';
import { LinkDialog } from './link-dialog';
import { readFragment, type Range } from './rewrite';
import { RewriteDialog } from './rewrite-dialog';
import styles from './editor.module.css';

const BLOCKS = ['paragraph', 'title', 'subtitle'] as const;

/** What each button does, and when it is on. */
const TOOLS = [
  ['bold', 'bold', (e) => e.toggleBold()],
  ['italic', 'italic', (e) => e.toggleItalic()],
  ['list', 'bulletList', (e) => e.toggleBulletList()],
  ['numbers', 'orderedList', (e) => e.toggleOrderedList()],
  ['tasks', 'taskList', (e) => e.toggleTaskList()],
  ['quote', 'blockquote', (e) => e.toggleBlockquote()],
] as const satisfies [
  ComponentProps<typeof Icon>['name'],
  string,
  (editor: ReturnType<Editor['chain']>) => ReturnType<Editor['chain']>,
][];

const TABLE = [
  ['addRow', (e) => e.addRowAfter()],
  ['addColumn', (e) => e.addColumnAfter()],
  ['deleteRow', (e) => e.deleteRow()],
  ['deleteColumn', (e) => e.deleteColumn()],
  ['deleteTable', (e) => e.deleteTable()],
] as const satisfies [
  string,
  (editor: ReturnType<Editor['chain']>) => ReturnType<Editor['chain']>,
][];

export function Toolbar({
  editor,
  pieceId,
  place,
}: {
  editor: Editor;
  pieceId: string;
  place: Place;
}) {
  const t = useTranslations('editor');
  const [linking, setLinking] = useState(false);
  const [adding, setAdding] = useState(false);
  const [rewriting, setRewriting] = useState<Range | null>(null);
  const { on, block, canRewrite } = useEditorState({
    editor,
    selector: ({ editor }) => ({
      on: [...TOOLS.map(([, name]) => name), 'link', 'table'].filter((name) =>
        editor.isActive(name),
      ),
      canRewrite: readFragment(editor) !== null,
      block: editor.isActive('heading', { level: 2 })
        ? 'title'
        : editor.isActive('heading')
          ? 'subtitle'
          : 'paragraph',
    }),
  });
  const chain = () => editor.chain().focus();
  return (
    <div role="group" aria-label={t('format')} className={styles.tools}>
      <Select
        aria-label={t('block')}
        value={block}
        onChange={({ target }) => {
          if (target.value === 'paragraph') chain().setParagraph().run();
          else {
            const level = target.value === 'title' ? 2 : 3;
            chain().setHeading({ level }).run();
          }
        }}
      >
        {BLOCKS.map((name) => (
          <option key={name} value={name}>
            {t(`blocks.${name}`)}
          </option>
        ))}
      </Select>
      {TOOLS.map(([icon, name, run]) => (
        <Tool
          key={name}
          icon={icon}
          label={t(`tools.${name}`)}
          on={on.includes(name)}
          onClick={() => run(chain()).run()}
        />
      ))}
      <Tool
        icon="link"
        label={t('tools.link')}
        on={on.includes('link')}
        onClick={() => setLinking(true)}
      />
      <Tool
        icon="image"
        label={t('tools.image')}
        onClick={() => setAdding(true)}
      />
      {on.includes('table') ? (
        <Menu
          id="table-options"
          label={t('tableOptions')}
          options={TABLE.map(([name, run]) => ({
            text: t(`table.${name}`),
            run: () => void run(chain()).run(),
          }))}
        />
      ) : (
        <Tool
          icon="table"
          label={t('tools.table')}
          onClick={() => chain().insertTable({ rows: 3, cols: 3 }).run()}
        />
      )}
      <button
        type="button"
        disabled={!canRewrite}
        title={canRewrite ? undefined : t('rewriteHelp')}
        onClick={() => setRewriting(readFragment(editor))}
        className={styles.rewrite}
      >
        {t('rewrite')}
      </button>
      {rewriting && (
        <RewriteDialog
          editor={editor}
          pieceId={pieceId}
          range={rewriting}
          onClose={() => setRewriting(null)}
        />
      )}
      {adding && (
        <ImageDialog
          editor={editor}
          place={place}
          onClose={() => setAdding(false)}
        />
      )}
      {linking && (
        <LinkDialog editor={editor} onClose={() => setLinking(false)} />
      )}
    </div>
  );
}

function Tool({
  icon,
  label,
  on,
  onClick,
}: {
  icon: ComponentProps<typeof Icon>['name'];
  label: string;
  /** Only for what can be on or off. */
  on?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={on}
      onClick={onClick}
      className={styles.tool}
    >
      <Icon name={icon} size={17} />
    </button>
  );
}
