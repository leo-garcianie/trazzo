import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import StarterKit from '@tiptap/starter-kit';
import { Image } from './image';

/** The same addresses the API accepts: documentContentSchema. */
export const isAddress = (href: string) =>
  /^(https?:\/\/|mailto:)\S+/i.test(href);

/** Only what the API accepts and DocumentView shows. */
export const createExtensions = (
  taskLabel: (text: string, done: boolean) => string,
) => [
  StarterKit.configure({
    codeBlock: false,
    // The page already has a title.
    heading: { levels: [2, 3] },
    link: { openOnClick: false, isAllowedUri: isAddress },
  }),
  TaskList,
  TaskItem.configure({
    nested: true,
    a11y: { checkboxLabel: (node, done) => taskLabel(node.textContent, done) },
  }),
  TableKit,
  Image,
];
