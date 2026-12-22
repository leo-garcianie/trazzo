import en from '../../messages/en.json';
import es from '../../messages/es.json';

/** Each text with its place and the values it takes. */
function textsOf(messages: object, path = ''): string[] {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === 'string'
      ? `${path}${key} ${(value.match(/\{\w+(?=[,}])/g) ?? []).sort().join(' ')}`
      : textsOf(value as object, `${path}${key}.`),
  );
}

describe('messages', () => {
  it('has every text in both languages, with the same values', () => {
    expect(textsOf(en).sort()).toEqual(textsOf(es).sort());
  });
});
