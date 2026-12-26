import { Editor } from '@tiptap/core';
import { documentContentSchema, plainText } from '@trazzo/contracts';
import { onTestFinished } from 'vitest';
import { createExtensions } from './extensions';

function write(content: string) {
  const editor = new Editor({
    extensions: createExtensions((text) => text),
    content,
  });
  // It has timers, that cannot outlive the test.
  onTestFinished(() => editor.destroy());
  return documentContentSchema.parse(editor.getJSON());
}

describe('what the editor writes', () => {
  it('is what the API accepts', () => {
    const content = write(`
      <h2>Title</h2><h3>Subtitle</h3><blockquote><p>Quote</p></blockquote><hr>
      <p><strong>a</strong><em>b</em><u>c</u><s>d</s><code>e</code><br>f</p>
      <ul><li><p>one</p></li></ul><ol><li><p>two</p></li></ol>
      <ul data-type="taskList"><li data-type="taskItem" data-checked="true">
      <p>done</p></li></ul>
      <table><tr><th><p>Head</p></th></tr><tr><td><p>Cell</p></td></tr></table>
      <p><a href="https://example.com">link</a></p>`);
    const types = content.content.map(({ type }) => type);
    expect(types).toEqual([
      ...['heading', 'heading', 'blockquote', 'horizontalRule', 'paragraph'],
      ...['bulletList', 'orderedList', 'taskList', 'table', 'paragraph'],
    ]);
  });

  it('keeps which file an image is, not its address', () => {
    const { content } = write(
      '<img data-file="f1" src="/files/f1" alt="A cup" width="40" height="30">',
    );
    expect(content[0]).toMatchObject({
      type: 'image',
      attrs: { fileId: 'f1', alt: 'A cup' },
    });
    expect(content[0].attrs).not.toHaveProperty('src');
  });

  it('leaves out what would not be saved', () => {
    // One bad link would make the API say no to the whole text.
    const content = write(`
      <p><a href="javascript:alert(1)">a</a><a href="/w">b</a></p>
      <pre><code>c</code></pre><h1>d</h1><img src="https://example.com/x.png">`);
    expect(JSON.stringify(content)).not.toMatch(/link|codeBlock|image/);
    expect(plainText(content)).toBe('ab\nc\nd');
  });
});
