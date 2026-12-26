import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import Form from 'next/form';
import { ListLink } from '@/components/list-link/list-link';
import type { ReactNode } from 'react';
import { Button } from '@/components/button/button';
import { Cover } from '@/components/cover/cover';
import { FilePreview } from '@/components/file-preview/file-preview';
import { pieceHref } from '@/projects/piece-href';
import { PieceList } from '@/projects/piece-list';
import { getWorkspace, search } from '@/server/api';
import { Empty, ListPage } from '../_shell/list-page';
import { Found } from './found';
import styles from './page.module.css';

/** What the API takes. */
const SHORTEST = 2;
const LONGEST = 100;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('search');
  return { title: t('title') };
}

export default async function SearchPage({
  params,
  searchParams,
}: PageProps<'/[locale]/w/[workspaceId]/search'>) {
  const { workspaceId } = await params;
  const { q } = await searchParams;
  const words = typeof q === 'string' ? q.trim().slice(0, LONGEST) : '';
  const home = `/w/${workspaceId}`;
  const [{ workspace }, found] = await Promise.all([
    getWorkspace(workspaceId),
    words.length >= SHORTEST ? search(workspaceId, words) : null,
  ]);
  const t = await getTranslations('search');
  const count =
    found && found.projects.length + found.pieces.length + found.files.length;
  return (
    <ListPage title={t('title')}>
      <Form action={`${home}/search`} role="search" className={styles.form}>
        <input
          // Going back to another search shows its words.
          key={words}
          type="search"
          name="q"
          aria-label={t('label')}
          placeholder={t('label')}
          defaultValue={words}
          required
          minLength={SHORTEST}
          maxLength={LONGEST}
          className={styles.input}
        />
        <Button type="submit">{t('search')}</Button>
      </Form>
      <p role="status" className={styles.count}>
        {count === null
          ? t('intro', { name: workspace.name })
          : t('count', { count, words })}
      </p>
      {count === 0 && <Empty>{t('nothing')}</Empty>}
      {found && found.projects.length > 0 && (
        <Section id="projects" title={t('projects')}>
          <ul className={styles.list}>
            {found.projects.map(({ id, name, cover, state }) => (
              <li key={id} className={styles.item}>
                <span className={styles.picture}>
                  <Cover cover={cover} />
                </span>
                <span>
                  <ListLink
                    href={`${home}/projects/${id}`}
                    className={styles.name}
                  >
                    <Found text={name} words={words} />
                  </ListLink>
                  {state === 'archived' && (
                    <span className={styles.where}>{t('archived')}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {found && found.pieces.length > 0 && (
        <Section id="pieces" title={t('pieces')}>
          <PieceList
            items={found.pieces.map(({ piece, project, excerpt }) => ({
              piece,
              href: pieceHref(workspaceId, project.id, piece.id),
              project: project.name,
              title: <Found text={piece.title} words={words} />,
              excerpt: excerpt && <Found text={excerpt} words={words} />,
            }))}
          />
        </Section>
      )}
      {found && found.files.length > 0 && (
        <Section id="files" title={t('files')}>
          <ul className={styles.list}>
            {found.files.map(({ file, piece, project }) => (
              <li key={file.id} className={styles.item}>
                <span className={styles.picture}>
                  <FilePreview file={file} />
                </span>
                <span>
                  <ListLink
                    href={pieceHref(workspaceId, project.id, piece.id)}
                    className={styles.name}
                  >
                    <Found text={file.name} words={words} />
                  </ListLink>
                  <span className={styles.where}>
                    {t('in', { piece: piece.title, project: project.name })}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </ListPage>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`found-${id}`}>
      <h2 id={`found-${id}`} className={styles.heading}>
        {title}
      </h2>
      {children}
    </section>
  );
}
