import { Editor } from '@tiptap/core';
import type { Document } from '@trazzo/contracts';
import { describe, expect, it, onTestFinished } from 'vitest';
import { createExtensions } from './extensions';
import { applyVersion, readFragment } from './rewrite';

const write = (content: Document['content']['content']) => {
  const editor = new Editor({
    extensions: createExtensions((text) => text),
    content: { type: 'doc', content },
  });
  // It has timers, that cannot outlive the test.
  onTestFinished(() => editor.destroy());
  return editor;
};
const bold = { type: 'text', text: 'luz suave', marks: [{ type: 'bold' }] };
const line = {
  type: 'paragraph',
  content: [{ type: 'text', text: 'Hola, ' }, bold],
} as const;
const select = (editor: Editor, from: number, to: number) => {
  editor.commands.setTextSelection({ from, to });
  return readFragment(editor);
};

describe('rewriting a fragment', () => {
  it('replaces it and keeps its format', () => {
    const editor = write([line] as never);
    const range = select(editor, 7, 16)!;
    expect(range.text).toBe('luz suave');
    applyVersion(editor, range, 'mañana clara', 'replace');
    expect(editor.getHTML()).toBe('<p>Hola, <strong>mañana clara</strong></p>');
  });

  it('leaves it and writes after it', () => {
    const editor = write([line] as never);
    applyVersion(editor, select(editor, 1, 5)!, 'Buenas', 'insert');
    expect(editor.getText()).toBe('Hola Buenas, luz suave');
  });

  it('needs something selected', () => {
    const editor = write([line] as never);
    expect(select(editor, 3, 3)).toBeNull();
  });
});
