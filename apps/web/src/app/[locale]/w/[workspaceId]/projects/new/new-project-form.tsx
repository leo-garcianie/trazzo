'use client';

import {
  projectTemplateSchema,
  TEMPLATE_COVERS,
  type Illustration as Cover,
  type NewProject,
  type ProjectTemplate,
} from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { startTransition, useActionState, useState } from 'react';
import { Button, ButtonLink } from '@/components/button/button';
import { Illustration } from '@/components/cover/illustration';
import { CoverPicker } from '@/projects/cover-picker';
import type { CreateError } from '@/server/actions';
import styles from './new-project-form.module.css';

export function NewProjectForm({
  create,
  back,
}: {
  create: (
    last: CreateError | null,
    project: NewProject,
  ) => Promise<CreateError>;
  back: string;
}) {
  const t = useTranslations('newProject');
  const [error, send, pending] = useActionState(create, null);
  const [name, setName] = useState('');
  const [template, setTemplate] = useState<ProjectTemplate>('identity');
  // Until they choose one, the cover follows the template.
  const [cover, setCover] = useState<Cover>();
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        // Sent by hand: a form with `action` is emptied, even if it fails.
        event.preventDefault();
        startTransition(() => send({ name, template, cover }));
      }}
    >
      <header className={styles.header}>
        <h1 className={styles.title}>{t('title')}</h1>
        <p className={styles.intro}>{t('intro')}</p>
      </header>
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
        {error && !pending && (
          <p role="alert" className={styles.error}>
            {t(`errors.${error}`)}
          </p>
        )}
      </div>
      <footer className={styles.footer}>
        <p className={styles.hint}>{t('hint')}</p>
        <ButtonLink href={back} variant="secondary">
          {t('cancel')}
        </ButtonLink>
        <Button type="submit" disabled={pending}>
          {t(pending ? 'pending' : 'create')}
        </Button>
      </footer>
    </form>
  );
}
