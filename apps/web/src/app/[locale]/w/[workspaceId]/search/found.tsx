/** A text with what was searched for marked. */
export function Found({ text, words }: { text: string; words: string }) {
  // Written by a person: it is text, never a pattern.
  const exact = words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // The odd ones are what is between the parentheses.
  return text
    .split(new RegExp(`(${exact})`, 'gi'))
    .map((part, index) =>
      index % 2 === 1 ? <mark key={index}>{part}</mark> : part,
    );
}
