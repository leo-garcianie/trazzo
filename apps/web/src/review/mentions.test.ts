import { describe, expect, it } from 'vitest';
import { addMention, cutMentions, readMentions } from './mentions';

const ana = { profileId: '1', fullName: 'Ana' };
const anaMaria = { profileId: '2', fullName: 'Ana María' };
const people = [ana, anaMaria];

describe('mentions', () => {
  it('knows who is named, and who only looks like it', () => {
    expect(readMentions('@Ana María, ¿lo ves?', people)).toEqual(['2']);
    expect(readMentions('Hola @Ana y @Ana María', people)).toEqual(['1', '2']);
    expect(readMentions('@Anabel, ana@Ana.mx? No.', [anaMaria])).toEqual([]);
    expect(readMentions('@Anabel', people)).toEqual([]);
  });

  it('cuts the text without losing anything', () => {
    const text = 'Hola @Ana, gracias';
    const parts = cutMentions(text, people);
    expect(parts.map(({ text }) => text).join('')).toBe(text);
    expect(parts[1]).toEqual({ text: '@Ana', person: ana });
  });

  it('is written where they were', () => {
    const box = document.createElement('textarea');
    document.body.append(box);
    box.value = 'Hola gracias';
    box.setSelectionRange(4, 4);
    addMention(box, ana);
    expect(box.value).toBe('Hola @Ana  gracias');
    expect(document.activeElement).toBe(box);
  });
});
