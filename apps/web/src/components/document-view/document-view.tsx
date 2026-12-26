import type { DocumentContent, DocumentNode } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { createElement, type ReactNode } from 'react';
import { cutText, type Note, type Piece } from './notes';
import styles from './document-view.module.css';

/** A text of the editor, only to read. */
export function DocumentView({
  content,
  notes = [],
}: {
  content: DocumentContent;
  /** What to point out. What was removed has to come in order. */
  notes?: Note[];
}) {
  const { pieces, rest } = cutText(content, notes);
  return (
    <div className={styles.document}>
      <Nodes nodes={content.content} pieces={pieces} />
      {rest.length > 0 && (
        <p>
          <del>{rest.join('')}</del>
        </p>
      )}
    </div>
  );
}

type Pieces = Map<DocumentNode, Piece[]>;

function Nodes({
  nodes = [],
  pieces,
}: {
  nodes?: DocumentNode[];
  pieces: Pieces;
}) {
  return nodes.map((node, index) => (
    <Node key={index} node={node} pieces={pieces} />
  ));
}

const TAGS = {
  paragraph: 'p',
  blockquote: 'blockquote',
  bulletList: 'ul',
  orderedList: 'ol',
  listItem: 'li',
  taskList: 'ul',
  tableRow: 'tr',
  tableCell: 'td',
} as const;

function Node({
  node,
  pieces,
}: {
  node: DocumentNode;
  pieces: Pieces;
}): ReactNode {
  const { type, attrs, content } = node;
  const children = <Nodes nodes={content} pieces={pieces} />;
  switch (type) {
    case 'text':
      return <Text node={node} pieces={pieces.get(node)} />;
    case 'heading':
      // The page already has a title, and this section another one.
      return createElement(
        `h${Math.min(6, Math.max(3, Number(attrs?.level) + 1))}`,
        null,
        children,
      );
    case 'hardBreak':
      return <br />;
    case 'horizontalRule':
      return <hr />;
    case 'taskItem':
      return <Task done={attrs?.checked === true}>{children}</Task>;
    case 'table':
      return (
        // It can be wider than a phone: whoever uses the keyboard scrolls too.
        <div className={styles.table} tabIndex={0}>
          <table>
            <tbody>{children}</tbody>
          </table>
        </div>
      );
    case 'tableHeader':
      return <th scope="col">{children}</th>;
    case 'image':
      // They come with the editor, which decides how they are kept.
      return null;
    default:
      return createElement(
        TAGS[type],
        type === 'taskList' ? { className: styles.tasks } : null,
        children,
      );
  }
}

function Task({ done, children }: { done: boolean; children: ReactNode }) {
  const t = useTranslations('document');
  return (
    <li>
      <span role="img" aria-label={t(done ? 'done' : 'toDo')}>
        {done ? '☑' : '☐'}
      </span>
      <div>{children}</div>
    </li>
  );
}

const MARKS = {
  bold: 'strong',
  italic: 'em',
  underline: 'u',
  strike: 's',
  code: 'code',
} as const;

function Text({
  node: { marks = [] },
  pieces = [],
}: {
  node: DocumentNode;
  pieces?: Piece[];
}) {
  return marks.reduce<ReactNode>(
    (inside, mark) =>
      mark.type === 'link' ? (
        <a href={mark.attrs.href} target="_blank" rel="noopener noreferrer">
          {inside}
        </a>
      ) : (
        createElement(MARKS[mark.type], null, inside)
      ),
    pieces.map((piece, index) => <Part key={index} piece={piece} />),
  );
}

function Part({ piece: { type, text, start, ids } }: { piece: Piece }) {
  if (type === 'removed') return <del>{text}</del>;
  // To know what someone selects: read-selection.ts.
  const part = <span data-start={start}>{text}</span>;
  if (type === 'added') return <ins>{part}</ins>;
  if (type !== 'comment') return part;
  return (
    <mark className={styles.comment}>
      {ids.map((id) => (
        <span key={id} id={`fragment-${id}`} />
      ))}
      {part}
    </mark>
  );
}
