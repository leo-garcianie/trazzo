import { formatOf, titleOf, typeOf, whatIsWrong } from './pick-file';

const file = (name: string, type = '', size = 1) => {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

describe('files to upload', () => {
  it('knows the type, even when the computer does not', () => {
    expect(typeOf(file('a.png', 'image/png'))).toBe('image/png');
    expect(typeOf(file('Plan.DOCX'))).toMatch(/wordprocessingml/);
    expect(typeOf(file('a.exe', 'application/x-msdownload'))).toBeNull();
  });

  it('says what cannot be sent', () => {
    expect(whatIsWrong(file('a.png', 'image/png'))).toBeNull();
    expect(whatIsWrong(file('a.exe'))).toBe('file.unsupported');
    expect(whatIsWrong(file('a.png', 'image/png', 0))).toBe('file.empty');
    const size = 51 * 1024 * 1024;
    expect(whatIsWrong(file('a.png', 'image/png', size))).toBe(
      'file.too_large',
    );
  });

  it.each([
    ['Foto final.v2.png', 'Foto final.v2'],
    ['.png', '.png'],
    [`${'a'.repeat(200)}.png`, 'a'.repeat(120)],
  ])('calls %s by its name', (name, title) => {
    expect(titleOf(name)).toBe(title);
  });

  it('knows the format by the shape', () => {
    const shapes = [
      [1080, 1080],
      [1080, 1350],
      [1080, 1920],
      [1920, 1080],
    ];
    expect(
      shapes.map(([width, height]) => formatOf({ width, height })),
    ).toEqual(['Feed', 'Feed', 'Story', 'Banner']);
    expect(formatOf(undefined)).toBeUndefined();
  });
});
