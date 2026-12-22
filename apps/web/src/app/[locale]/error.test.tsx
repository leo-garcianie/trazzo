import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../../messages/es.json';
import ErrorPage from './error';

describe('ErrorPage', () => {
  it('says its code but not what failed, and lets try again', async () => {
    const reset = vi.fn();
    const error = Object.assign(new Error('secret detail'), { digest: '123' });
    render(
      <NextIntlClientProvider locale="es" messages={messages}>
        <ErrorPage error={error} reset={reset} />
      </NextIntlClientProvider>,
    );
    expect(screen.getByText('Código del error: 123')).toBeVisible();
    expect(screen.queryByText(/secret/)).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Volver a intentar' }),
    );
    expect(reset).toHaveBeenCalledOnce();
  });
});
