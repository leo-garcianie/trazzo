import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../../messages/en.json';
import * as shapes from './shapes';

describe('what is seen while a page loads', () => {
  const { ProjectsLoading, AccountLoading, ...pages } = shapes;
  it.each(Object.entries(pages))('%s says it only once', (_, Shape) => {
    const { container } = render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <Shape />
      </NextIntlClientProvider>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    // The rest is only a drawing.
    expect(container.querySelector('[aria-hidden] [role]')).toBeNull();
  });

  it('is quiet in the sidebar, next to a page that says it', () => {
    render(
      <>
        <ProjectsLoading />
        <AccountLoading />
      </>,
    );
    expect(screen.queryByRole('status')).toBeNull();
  });
});
