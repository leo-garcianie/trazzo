import type { BrandKit } from '@trazzo/contracts';
import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { FilePreview } from '@/components/file-preview/file-preview';
import { getBrandKits, getWorkspace } from '@/server/api';
import settings from '../settings.module.css';
import styles from './brand-kits.module.css';
import { KitMenu } from './kit-menu';
import { NewKit } from './new-kit';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings');
  return { title: t('brand-kits') };
}

export default async function BrandKitsPage({
  params,
}: PageProps<'/[locale]/w/[workspaceId]/settings/brand-kits'>) {
  const { workspaceId } = await params;
  const [{ workspace }, kits] = await Promise.all([
    getWorkspace(workspaceId),
    getBrandKits(workspaceId),
  ]);
  const t = await getTranslations('brandKits');
  const { brandKits } = await getMessages();
  const canWrite = workspace.role !== 'viewer';
  return (
    <NextIntlClientProvider messages={{ brandKits }}>
      <div className={settings.section}>
        <p className={settings.text}>{t('intro')}</p>
        {canWrite && <NewKit workspaceId={workspaceId} />}
        {kits.length === 0 ? (
          <p className={settings.text}>{t('empty')}</p>
        ) : (
          <ul className={styles.list}>
            {kits.map((kit) => (
              <Kit key={kit.id} kit={kit} canWrite={canWrite} />
            ))}
          </ul>
        )}
      </div>
    </NextIntlClientProvider>
  );
}

function Kit({ kit, canWrite }: { kit: BrandKit; canWrite: boolean }) {
  const { id, name, logo, colors, voice } = kit;
  return (
    <li className={styles.kit} aria-labelledby={`kit-${id}`}>
      <div className={styles.top}>
        {logo && (
          <span className={styles.logo}>
            <FilePreview file={logo} whole />
          </span>
        )}
        <h2 id={`kit-${id}`} className={settings.heading}>
          {name}
        </h2>
        {canWrite && <KitMenu kit={kit} />}
      </div>
      {colors.length > 0 && (
        <ul className={styles.colors}>
          {colors.map((color, index) => (
            <li key={index}>
              <span
                className={styles.color}
                style={{ backgroundColor: color.hex }}
              />
              <span className={styles.colorName}>{color.name}</span>
              <span className={styles.hex}>{color.hex.toUpperCase()}</span>
            </li>
          ))}
        </ul>
      )}
      {voice && <p className={styles.voice}>{voice}</p>}
    </li>
  );
}
