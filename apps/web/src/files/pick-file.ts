import { MAX_FILE_BYTES, MIME_TYPES, type CreateFile } from '@trazzo/contracts';

type MimeType = CreateFile['mimeType'];

const OFFICE = 'application/vnd.openxmlformats-officedocument';
/** Some computers do not know the type of these. */
const BY_ENDING: Record<string, MimeType> = {
  docx: `${OFFICE}.wordprocessingml.document`,
  xlsx: `${OFFICE}.spreadsheetml.sheet`,
  pptx: `${OFFICE}.presentationml.presentation`,
  mov: 'video/quicktime',
  webp: 'image/webp',
  zip: 'application/zip',
};

/** What the window to choose files offers. */
export const ACCEPT = [
  ...MIME_TYPES,
  ...Object.keys(BY_ENDING).map((ending) => `.${ending}`),
].join(',');

export function typeOf({ name, type }: File): MimeType | null {
  const known = MIME_TYPES.find((mime) => mime === type);
  return known ?? BY_ENDING[name.split('.').at(-1)!.toLowerCase()] ?? null;
}

/** What is wrong with a file, before sending it. */
export function whatIsWrong(file: File) {
  if (!typeOf(file)) return 'file.unsupported';
  if (file.size === 0) return 'file.empty';
  return file.size > MAX_FILE_BYTES ? 'file.too_large' : null;
}

/** "Foto final.png" is shown as "Foto final". */
export const titleOf = (name: string) =>
  (name.replace(/\.[^.]+$/, '').trim() || name).slice(0, 120).trim();

/** The kind of creative, from its shape. */
export function formatOf(size?: { width: number; height: number }) {
  if (!size) return undefined;
  const shape = size.width / size.height;
  if (shape < 0.7) return 'Story';
  return shape > 1.3 ? 'Banner' : 'Feed';
}
