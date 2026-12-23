import { readSelection } from './read-selection';

const plain = 'Hola mundo\nAdiós';

describe('readSelection', () => {
  let root: HTMLElement;
  beforeEach(() => {
    document.body.innerHTML =
      '<p>Fuera</p><div><p><span data-start="0">Hola </span><strong>' +
      '<span data-start="5">mundo</span></strong></p>' +
      '<p><span data-start="11">Adiós</span></p></div>';
    root = document.querySelector('div')!;
    // jsdom has no layout.
    Range.prototype.getBoundingClientRect = () => new DOMRect();
  });
  const text = (index: number) =>
    root.querySelectorAll('[data-start]')[index].firstChild!;
  const select = (from: Node, start: number, to: Node, end: number) => {
    document.getSelection()!.setBaseAndExtent(from, start, to, end);
    const read = readSelection(root, plain);
    return read && [read.start, read.quote];
  };

  it('reads a selection over several parts, without its spaces', () => {
    expect(select(text(0), 1, text(0), 3)).toEqual([1, 'ol']);
    expect(select(text(0), 4, text(2), 2)).toEqual([5, 'mundo\nAd']);
  });

  it('reads a whole line, as three clicks select it', () => {
    const [first, second] = root.querySelectorAll('p');
    expect(select(first, 0, second, 0)).toEqual([0, 'Hola mundo']);
  });

  it('reads nothing outside the text', () => {
    const outside = document.querySelector('p')!.firstChild!;
    expect(select(outside, 0, text(0), 3)).toBeNull();
    expect(select(text(0), 2, text(0), 2)).toBeNull();
    expect(select(text(0), 4, text(0), 5)).toBeNull();
  });
});
