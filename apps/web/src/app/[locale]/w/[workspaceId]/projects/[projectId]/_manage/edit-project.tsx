import type { BrandKit, Member, Project } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition, type SubmitEvent } from 'react';
import { send } from '@/browser/api';
import { Button } from '@/components/button/button';
import { Dialog } from '@/components/dialog/dialog';
import styles from '@/components/dialog/dialog.module.css';
import { Select } from '@/components/select/select';
import { uploadCover, type ChosenCover } from '@/projects/own-cover';
import { CoverPicker } from '@/projects/cover-picker';
import { readChanges } from './changes';

export function EditProject({
  project: current,
  members,
  brandKits,
  onClose,
}: {
  project: Project;
  members: Member[];
  brandKits: Pick<BrandKit, 'id' | 'name'>[];
  onClose: () => void;
}) {
  const t = useTranslations('manageProject');
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  // As it was when they opened it, even if someone changes it meanwhile.
  const [project] = useState(current);
  const [cover, setCover] = useState<ChosenCover>(project.cover);
  const [failed, setFailed] = useState(false);
  const [pending, startSaving] = useTransition();

  function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const isNew = 'photo' in cover;
    const changes = readChanges(project, form, isNew ? project.cover : cover);
    setFailed(!changes);
    if (!changes) return;
    startSaving(async () => {
      if (isNew) {
        const kept = await uploadCover(cover, project.workspaceId);
        if (!kept) return setFailed(true);
        // If saving fails, the photo is not sent again.
        setCover(kept);
        changes.cover = kept;
      }
      if (Object.keys(changes).length > 0) {
        const error = await send('PATCH', `/projects/${project.id}`, changes);
        setFailed(error !== null);
        if (error) return;
        router.refresh();
      }
      dialog.current?.close();
    });
  }

  return (
    <Dialog ref={dialog} title={t('edit')} onClose={onClose}>
      <form onSubmit={save}>
        <div className={styles.fields}>
          <label className={styles.wide}>
            {t('name')}
            <input
              name="name"
              defaultValue={project.name}
              required
              pattern=".*\S.*"
              maxLength={120}
              autoComplete="off"
              className={styles.input}
            />
          </label>
          <label>
            {t('due')}
            <input
              name="due"
              type="date"
              defaultValue={project.dueOn ?? ''}
              className={styles.input}
            />
          </label>
          <label>
            {t('budget')}
            <input
              name="budget"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              defaultValue={
                project.budget ? project.budget.amountMinor / 100 : ''
              }
              className={styles.input}
            />
          </label>
          <label className={styles.wide}>
            {t('lead')}
            <Select name="lead" defaultValue={project.lead?.id ?? ''}>
              <option value="">{t('noLead')}</option>
              {members.map(({ profileId, fullName }) => (
                <option key={profileId} value={profileId}>
                  {fullName}
                </option>
              ))}
            </Select>
          </label>
          <label className={styles.wide}>
            {t('brandKit')}
            <Select name="brandKit" defaultValue={project.brandKitId ?? ''}>
              <option value="">{t('noBrandKit')}</option>
              {brandKits.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          </label>
          <div className={styles.wide}>
            <CoverPicker cover={cover} onChange={setCover} />
          </div>
        </div>
        {failed && !pending && (
          <p role="alert" className={styles.error}>
            {t('failed')}
          </p>
        )}
        <footer className={styles.footer}>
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
