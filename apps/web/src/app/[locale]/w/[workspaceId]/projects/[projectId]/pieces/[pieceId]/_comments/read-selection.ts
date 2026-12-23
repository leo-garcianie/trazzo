import type { Fragment } from './fragment';

/** The API takes no more in one comment. */
const LONGEST = 5000;

/**
 * What is selected inside a text. Each of its parts says in `data-start` where
 * it goes in `plain`, the same text without format.
 */
export function readSelection(
  root: HTMLElement,
  plain: string,
): (Fragment & { box: DOMRect }) | null {
  const selection = root.ownerDocument.getSelection();
  if (!selection || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return null;
  const parts = [...root.querySelectorAll<HTMLElement>('[data-start]')]
    .map((part) => ({ at: Number(part.dataset.start), text: part.firstChild! }))
    .filter(({ text }) => range.intersectsNode(text));
  if (parts.length === 0) return null;
  const [first, last] = [parts[0], parts.at(-1)!];
  const from =
    first.at + (range.startContainer === first.text ? range.startOffset : 0);
  const to =
    last.at +
    (range.endContainer === last.text
      ? range.endOffset
      : last.text.textContent!.length);
  const selected = plain.slice(from, to);
  const quote = selected.trim();
  if (!quote || quote.length > LONGEST) return null;
  return {
    start: from + selected.indexOf(quote),
    quote,
    box: range.getBoundingClientRect(),
  };
}
