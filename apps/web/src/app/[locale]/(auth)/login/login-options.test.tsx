import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { EnterError } from '@/server/actions';
import messages from '../../../../../messages/en.json';
import { LoginOptions } from './login-options';

function show(enter: (form: FormData) => Promise<EnterError>) {
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <LoginOptions enter={(_last, form) => enter(form)} />
    </NextIntlClientProvider>,
  );
}
const demo = () => screen.getByRole('button', { name: /demo/ });

describe('LoginOptions', () => {
  it('waits for the answer, and cannot be sent twice', async () => {
    let finish!: (error: EnterError) => void;
    const enter = vi.fn(
      () => new Promise<EnterError>((resolve) => (finish = resolve)),
    );
    show(enter);
    await userEvent.click(demo());
    expect(demo()).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('One moment');
    await userEvent.click(demo());
    expect(enter).toHaveBeenCalledOnce();

    finish('failed');
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(demo()).toBeEnabled();
  });

  it('says which way in was chosen, and the language', async () => {
    const sent: (FormDataEntryValue | null)[] = [];
    show((form) => {
      sent.push(form.get('method'), form.get('locale'));
      return Promise.resolve('busy');
    });
    await userEvent.click(demo());
    expect(await screen.findByRole('alert')).toHaveTextContent('an hour');
    expect(sent).toEqual(['demo', 'en']);
  });
});
