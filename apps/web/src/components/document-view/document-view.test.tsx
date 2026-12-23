import { render, screen } from '@testing-library/react';
import type { DocumentNode } from '@trazzo/contracts';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../../messages/es.json';
import { DocumentView } from './document-view';

const text = (text: string, marks?: DocumentNode['marks']): DocumentNode => ({
  type: 'text',
  text,
  marks,
});
const show = (...content: DocumentNode[]) =>
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <DocumentView content={{ type: 'doc', content }} />
    </NextIntlClientProvider>,
  );

describe('DocumentView', () => {
  it('keeps the titles under the ones of the page', () => {
    show(
      { type: 'heading', attrs: { level: 1 }, content: [text('Goal')] },
      { type: 'heading', attrs: { level: 3 }, content: [text('Detail')] },
    );
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Goal');
    expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent(
      'Detail',
    );
  });

  it('shows the marks of a text, one inside the other', () => {
    const href = 'https://example.com';
    show({
      type: 'paragraph',
      content: [
        text('see this', [{ type: 'bold' }, { type: 'link', attrs: { href } }]),
      ],
    });
    const link = screen.getByRole('link', { name: 'see this' });
    expect(link).toHaveAttribute('href', href);
    expect(link.querySelector('strong')).toHaveTextContent('see this');
  });

  it('says which tasks are done', () => {
    const task = (checked: boolean): DocumentNode => ({
      type: 'taskItem',
      attrs: { checked },
      content: [{ type: 'paragraph', content: [text('Task')] }],
    });
    show({ type: 'taskList', content: [task(true), task(false)] });
    expect(screen.getByRole('img', { name: 'Hecha' })).toBeVisible();
    expect(screen.getByRole('img', { name: 'Pendiente' })).toBeVisible();
  });
});
