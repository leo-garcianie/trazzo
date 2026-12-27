import {
  projectTemplateSchema,
  TEMPLATE_COVERS,
  type NewProject,
  type ProjectTemplate,
} from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
} from 'react';
import { useAnswer } from '@/browser/use-answer';
import { Button } from '@/components/button/button';
import { Illustration } from '@/components/cover/illustration';
import { Dialog } from '@/components/dialog/dialog';
import { uploadCover, type ChosenCover } from '@/projects/own-cover';
import { CoverPicker } from '@/projects/cover-picker';
import { createProject, type CreateError, type Going } from '@/server/actions';
import styles from './new-project-dialog.module.css';

export function NewProjectDialog({
  workspaceId,
  onClose,
  create = createProject.bind(null, workspaceId),
}: {
  workspaceId: string;
  onClose: () => void;
  create?: (
    last: CreateError | Going | null,
    project: NewProject,
  ) => Promise<CreateError | Going>;
}) {
  const t = useTranslations('newProject');
  const dialog = useRef<HTMLDialogElement>(null);
  const [answer, send, sending] = useActionState(create, null);
  const { error, going } = useAnswer(answer);
  const [notUploaded, setNotUploaded] = useState(false);
  const [uploading, startUploading] = useTransition();
  // The page of the project is already on its way.
  useEffect(() => {
    if (going) dialog.current?.close();
  }, [going]);
  const pending = uploading || sending || going;
  const [name, setName] = useState('');
  const [template, setTemplate] = useState<ProjectTemplate>('identity');
  // Until they choose one, the cover follows the template.
  const [cover, setCover] = useState<ChosenCover>();
  return (
    <Dialog ref={dialog} title={t('title')} onClose={onClose} wide>
      <form
        onSubmit={(event) => {
          // Sent by hand: a form with `action` is emptied, even if it fails.
          event.preventDefault();
          startUploading(async () => {
            const kept = cover && (await uploadCover(cover, workspaceId));
            setNotUploaded(kept === null);
            if (kept === null) return;
            // If creating it fails, the photo is not sent again.
            setCover(kept);
            startTransition(() => send({ name, template, cover: kept }));
          });
        }}
      >
        <p className={styles.intro}>{t('intro')}</p>
        <div className={styles.fields}>
          <label>
            <span className={styles.label}>{t('name')}</span>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t('example')}
              required
              pattern=".*\S.*"
              maxLength={120}
              autoComplete="off"
              className={styles.input}
            />
          </label>
          <fieldset className={styles.group}>
            <legend className={styles.label}>{t('template')}</legend>
            <div className={styles.templates}>
              {projectTemplateSchema.options.map((option) => (
                <label key={option} className={styles.template}>
                  <span className={styles.drawing}>
                    <Illustration illustration={TEMPLATE_COVERS[option]} />
                  </span>
                  <span className={styles.option}>
                    <input
                      type="radio"
                      name="template"
                      checked={template === option}
                      onChange={() => setTemplate(option)}
                      aria-labelledby={`${option}-name`}
                      aria-describedby={`${option}-pieces`}
                    />
                    <span id={`${option}-name`}>
                      {t(`templates.${option}.name`)}
                    </span>
                  </span>
                  <span id={`${option}-pieces`} className={styles.pieces}>
                    {t(`templates.${option}.pieces`)}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <CoverPicker
            cover={cover ?? TEMPLATE_COVERS[template]}
            onChange={setCover}
          />
          {(notUploaded || error) && !pending && (
            <p role="alert" className={styles.error}>
              {t(`errors.${notUploaded || !error ? 'failed' : error}`)}
            </p>
          )}
        </div>
        <footer className={styles.footer}>
          <p className={styles.hint}>{t('hint')}</p>
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            {t('cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {t(pending ? 'pending' : 'create')}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
