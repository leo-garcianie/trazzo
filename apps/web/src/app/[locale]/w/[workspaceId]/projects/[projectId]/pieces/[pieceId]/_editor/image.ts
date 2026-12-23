import { mergeAttributes, Node } from '@tiptap/core';

/**
 * An image of the project inside a text. It keeps which file it is and not
 * its address, so nobody can bring one from outside.
 */
export const Image = Node.create({
  name: 'image',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return Object.fromEntries(
      (['fileId', 'alt', 'width', 'height'] as const).map((name) => [
        name,
        {
          default: null,
          parseHTML: (element: HTMLElement) =>
            element.getAttribute(name === 'fileId' ? 'data-file' : name),
          rendered: false,
        },
      ]),
    );
  },
  parseHTML: () => [{ tag: 'img[data-file]' }],
  renderHTML: ({ node, HTMLAttributes }) => {
    const { fileId, alt, width, height } = node.attrs;
    return [
      'img',
      mergeAttributes(HTMLAttributes, {
        'data-file': fileId as string,
        src: `/files/${fileId}`,
        alt: (alt as string | null) ?? '',
        width: width as number | null,
        height: height as number | null,
      }),
    ];
  },
});
