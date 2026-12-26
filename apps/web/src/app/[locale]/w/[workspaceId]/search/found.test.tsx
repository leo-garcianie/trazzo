import { render } from '@testing-library/react';
import { Found } from './found';

describe('Found', () => {
  it.each([
    ['Luz suave, luz nueva', 'luz', ['Luz', 'luz']],
    ['¿Cuánto? (todo)', '(todo)', ['(todo)']],
    ['Nada', 'x', []],
  ])('marks in "%s" each "%s"', (text, words, marked) => {
    const { container } = render(<Found text={text} words={words} />);
    expect(container.textContent).toBe(text);
    const marks = [...container.querySelectorAll('mark')];
    expect(marks.map((mark) => mark.textContent)).toEqual(marked);
  });
});
