import type { Editor } from '@tiptap/core';

/** What the API accepts at once. */
const MAX_LETTERS = 4000;

export type Range = { from: number; to: number; text: string };

/** The selected fragment, if it can be rewritten. */
export function readFragment({ state }: Editor): Range | null {
  const { from, to } = state.selection;
  const text = state.doc.textBetween(from, to, '\n').trim();
  return text && text.length <= MAX_LETTERS ? { from, to, text } : null;
}

/** Puts a version in place of the fragment, or right after it. */
export function applyVersion(
  editor: Editor,
  { from, to }: Range,
  version: string,
  how: 'replace' | 'insert',
) {
  return editor
    .chain()
    .focus()
    .command(({ tr }) => {
      // As text, it keeps the format of where it goes.
      if (how === 'replace') tr.insertText(version, from, to);
      else tr.insertText(` ${version}`, to);
      return true;
    })
    .run();
}
