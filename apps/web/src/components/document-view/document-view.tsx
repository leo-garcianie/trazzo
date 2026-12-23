import type { DocumentContent, DocumentNode } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { createElement, Fragment, type ReactNode } from 'react';
import styles from './document-view.module.css';

/** A text of the editor, only to read. */
export function DocumentView({ content }: { content: DocumentContent }) {
  return (
    <div className={styles.document}>
      <Nodes nodes={content.content} />
    </div>
  );
}

function Nodes({ nodes = [] }: { nodes?: DocumentNode[] }) {
  return nodes.map((node, index) => <Node key={index} node={node} />);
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

function Node({ node }: { node: DocumentNode }): ReactNode {
  const { type, attrs, content } = node;
  const children = <Nodes nodes={content} />;
  switch (type) {
    case 'text':
      return <Text node={node} />;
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

function Text({ node: { text, marks = [] } }: { node: DocumentNode }) {
  return marks.reduce<ReactNode>(
    (inside, mark) =>
      mark.type === 'link' ? (
        <a href={mark.attrs.href} target="_blank" rel="noopener noreferrer">
          {inside}
        </a>
      ) : (
        createElement(MARKS[mark.type], null, inside)
      ),
    <Fragment>{text}</Fragment>,
  );
}
