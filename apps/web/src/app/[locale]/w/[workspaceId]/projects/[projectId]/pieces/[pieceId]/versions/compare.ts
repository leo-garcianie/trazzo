import { diffWordsWithSpace } from 'diff';
import type { Note } from '@/components/document-view/notes';

/** What changed in a text, word by word. */
export function compare(before: string, after: string): Note[] {
  // Two very different long texts could take minutes: then, all is new.
  const changes = diffWordsWithSpace(before, after, { timeout: 500 }) ?? [
    { removed: true, added: false, value: before },
    { removed: false, added: true, value: after },
  ];
  let at = 0;
  return changes.flatMap(({ added, removed, value }): Note[] => {
    if (removed) return [{ type: 'removed', at, text: value }];
    const start = at;
    at += value.length;
    return added ? [{ type: 'added', start, end: at }] : [];
  });
}
