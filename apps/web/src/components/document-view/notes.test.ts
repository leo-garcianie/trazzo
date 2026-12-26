import {
  plainText,
  type DocumentContent,
  type DocumentNode,
} from '@trazzo/contracts';
import { cutText, type Note } from './notes';

const text = (text: string): DocumentNode => ({ type: 'text', text });
const line = (...content: DocumentNode[]): DocumentNode => ({
  type: 'paragraph',
  content,
});
// "Hola mundo", an empty line, a list and a break.
const content: DocumentContent = {
  type: 'doc',
  content: [
    line(text('Hola '), { ...text('mundo'), marks: [{ type: 'bold' }] }),
    line(),
    {
      type: 'bulletList',
      content: [
        { type: 'listItem', content: [line(text('Uno'))] },
        {
          type: 'listItem',
          content: [line(text('Dos'), { type: 'hardBreak' }, text('Tres'))],
        },
      ],
    },
  ],
};
const show = (...notes: Note[]) =>
  [...cutText(content, notes).pieces.values()].map((pieces) =>
    pieces
      .map(({ text, type }) => (type ? `[${type[0]}:${text}]` : text))
      .join(''),
  );

describe('cutText', () => {
  it('counts the letters as plainText does', () => {
    const plain = plainText(content);
    for (const [{ text }, pieces] of cutText(content, []).pieces) {
      expect(pieces).toHaveLength(1);
      expect(plain.startsWith(text!, pieces[0].start)).toBe(true);
    }
  });

  it('marks a fragment over several texts and lines', () => {
    const start = plainText(content).indexOf('mundo') - 2;
    const note = { type: 'comment', id: 'a', start, end: start + 10 } as const;
    expect(show(note)).toEqual([
      'Hol[c:a ]',
      '[c:mundo]',
      '[c:Un]o',
      'Dos',
      'Tres',
    ]);
    const ids = [...cutText(content, [note]).pieces.values()].flatMap((all) =>
      all.flatMap(({ ids }) => ids),
    );
    expect(ids).toEqual(['a']);
  });

  it('shows what was added and removed in its place', () => {
    expect(
      show(
        { type: 'removed', at: 0, text: 'Ay ' },
        { type: 'added', start: 0, end: 4 },
        { type: 'removed', at: 10, text: '!' },
        { type: 'removed', at: 15, text: 'Fin' },
      ),
    ).toEqual(['[r:Ay ][a:Hola] ', 'mundo[r:!]', 'Uno', '[r:Fin]Dos', 'Tres']);
  });

  it('keeps what has no place, as in an empty text', () => {
    const { rest } = cutText({ type: 'doc', content: [] }, [
      { type: 'removed', at: 0, text: 'Todo' },
    ]);
    expect(rest).toEqual(['Todo']);
  });
});
