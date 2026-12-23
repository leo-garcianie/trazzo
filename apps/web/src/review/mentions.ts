/** Someone of the team who can be mentioned. */
export type Person = { profileId: string; fullName: string };

const mark = ({ fullName }: Person) => `@${fullName}`;

/** Writes a mention where they were writing. */
export function addMention(box: HTMLTextAreaElement, person: Person) {
  const { selectionStart: at, selectionEnd: end, value } = box;
  const space = at > 0 && !/\s/.test(value[at - 1]) ? ' ' : '';
  box.focus();
  box.setRangeText(`${space}${mark(person)} `, at, end, 'end');
}

/** Whoever is named in the text when it is sent. */
export function readMentions(text: string, people: Person[]) {
  return cutMentions(text, people).flatMap(({ person }) =>
    person ? person.profileId : [],
  );
}

/** The text in parts, to point out who it mentions. */
export function cutMentions(
  text: string,
  people: Person[],
): { text: string; person?: Person }[] {
  // "@Ana María" before "@Ana".
  const names = people.toSorted(
    (one, other) => other.fullName.length - one.fullName.length,
  );
  const parts: { text: string; person?: Person }[] = [];
  let rest = 0;
  for (let at = text.indexOf('@'); at !== -1; at = text.indexOf('@', at + 1)) {
    const person = names.find(
      (one) =>
        text.startsWith(mark(one), at) &&
        !/[\p{L}\p{N}]/u.test(text[at + mark(one).length] ?? ''),
    );
    if (!person) continue;
    const end = at + mark(person).length;
    parts.push({ text: text.slice(rest, at) }, { text: mark(person), person });
    rest = end;
  }
  return [...parts, { text: text.slice(rest) }].filter(({ text }) => text);
}
