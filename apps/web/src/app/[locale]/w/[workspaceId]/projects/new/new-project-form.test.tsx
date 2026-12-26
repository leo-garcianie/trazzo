import type { NewProject } from '@trazzo/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../../../../../../messages/en.json';
import { NewProjectForm } from './new-project-form';

vi.mock('next/navigation', () => ({ useRouter: () => router }));
const router = { push: vi.fn() };

const sent: NewProject[] = [];
beforeEach(() => {
  sent.length = 0;
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <NewProjectForm
        workspaceId="w1"
        back="/"
        create={(_last, project) => {
          sent.push(project);
          return Promise.resolve('limit');
        }}
      />
    </NextIntlClientProvider>,
  );
});

const radio = (name: string) => screen.getByRole('radio', { name });
const create = () =>
  userEvent.click(screen.getByRole('button', { name: 'Create project' }));

describe('NewProjectForm', () => {
  it('needs a name', async () => {
    await create();
    await userEvent.type(screen.getByRole('textbox'), '   ');
    await create();
    expect(sent).toEqual([]);
  });

  it('shows the cover of the template, and lets the API choose it', async () => {
    await userEvent.type(screen.getByRole('textbox'), 'Spring');
    expect(radio('Stamp')).toBeChecked();
    await userEvent.click(radio('Launch'));
    expect(radio('Megaphone')).toBeChecked();
    expect(radio('Rose')).toBeChecked();
    await create();
    expect(sent).toEqual([
      { name: 'Spring', template: 'launch', cover: undefined },
    ]);
  });

  it('keeps the chosen cover, and what was written if it fails', async () => {
    await userEvent.type(screen.getByRole('textbox'), 'Spring');
    await userEvent.click(screen.getByRole('button', { name: 'See all 24' }));
    await userEvent.click(radio('Camera'));
    await userEvent.click(radio('Ink'));
    await userEvent.click(radio('Social'));
    await create();
    const cover = { key: 'camera', background: 'ink' };
    expect(sent).toEqual([{ name: 'Spring', template: 'social', cover }]);
    expect(await screen.findByRole('alert')).toHaveTextContent('no room');
    expect(screen.getByRole('textbox')).toHaveValue('Spring');
    expect(radio('Camera')).toBeChecked();
  });
});
