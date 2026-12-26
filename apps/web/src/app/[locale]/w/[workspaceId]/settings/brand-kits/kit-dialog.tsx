import { createBrandKitSchema, type BrandKit } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { send } from '@/browser/api';
import { upload } from '@/browser/upload';
import { useSend } from '@/browser/use-send';
import { Button } from '@/components/button/button';
import { Dialog } from '@/components/dialog/dialog';
import dialogStyles from '@/components/dialog/dialog.module.css';
import { ColorsField } from './colors-field';
import { LogoField, type Logo } from './logo-field';

/** For a new kit, or to change one. */
export function KitDialog({
  workspaceId,
  kit,
  onClose,
}: {
  workspaceId: string;
  kit?: BrandKit;
  onClose: () => void;
}) {
  const t = useTranslations('brandKits');
  const dialog = useRef<HTMLDialogElement>(null);
  const { run, pending, error } = useSend();
  const [colors, setColors] = useState(kit?.colors ?? []);
  const [logo, setLogo] = useState<Logo | null>(kit?.logo ?? null);

  /** Undefined leaves the one there is. */
  async function sendLogo() {
    if (!logo?.file) return { id: logo ? undefined : null, error: null };
    const { file } = logo;
    const { data, error } = await upload(file, { workspaceId }, () => {});
    return { id: data?.id, error };
  }

  const save = (form: FormData) =>
    run(
      async () => {
        const fields = createBrandKitSchema.safeParse({
          name: form.get('name'),
          voice: form.get('voice'),
          colors,
        });
        if (!fields.success) return 'invalid';
        const { id, error } = await sendLogo();
        if (error) return error.startsWith('file.') ? 'logo' : error;
        const body = { ...fields.data, logoFileId: id };
        return kit
          ? send('PATCH', `/brand-kits/${kit.id}`, body)
          : send('POST', `/workspaces/${workspaceId}/brand-kits`, body);
      },
      () => dialog.current?.close(),
    );

  return (
    <Dialog
      ref={dialog}
      title={kit ? t('editTitle', { name: kit.name }) : t('new')}
      onClose={onClose}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save(new FormData(event.currentTarget));
        }}
      >
        <div className={dialogStyles.fields}>
          <label className={dialogStyles.wide}>
            {t('name')}
            <input
              name="name"
              defaultValue={kit?.name}
              placeholder={t('example')}
              required
              pattern=".*\S.*"
              maxLength={80}
              autoComplete="off"
              className={dialogStyles.input}
            />
          </label>
          <div className={dialogStyles.wide}>
            <LogoField logo={logo} onChange={setLogo} />
          </div>
          <div className={dialogStyles.wide}>
            <ColorsField colors={colors} onChange={setColors} />
          </div>
          <label className={dialogStyles.wide}>
            {t('voice')}
            <textarea
              name="voice"
              rows={5}
              maxLength={2000}
              defaultValue={kit?.voice}
              placeholder={t('voiceExample')}
              className={dialogStyles.input}
            />
          </label>
        </div>
        {error && (
          <p role="alert" className={dialogStyles.error}>
            {t(ERRORS[error] ?? 'failed')}
          </p>
        )}
        <footer className={dialogStyles.footer}>
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            {t('cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {t(pending ? 'saving' : 'save')}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}

const ERRORS: Record<string, 'nameTaken' | 'badLogo' | 'badColors'> = {
  'brand_kit.name_taken': 'nameTaken',
  logo: 'badLogo',
  invalid: 'badColors',
};
