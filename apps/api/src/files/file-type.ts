import type { CreateFile } from '@trazzo/contracts';

type MimeType = CreateFile['mimeType'];

const startsWith =
  (signature: string, at = 0) =>
  (head: Uint8Array) =>
    Buffer.from(head).toString('latin1', at, at + signature.length) ===
    signature;

const isZip = startsWith('PK\x03\x04');
const isSvg = (head: Uint8Array) =>
  /^\uFEFF?\s*<(\?xml|!--|!DOCTYPE svg|svg)[\s\S]*$/i.test(
    Buffer.from(head).toString('utf8'),
  );

/** How each type begins. The name and the declared type can say anything. */
const SIGNATURES: Record<MimeType, (head: Uint8Array) => boolean> = {
  'image/jpeg': startsWith('\xFF\xD8\xFF'),
  'image/png': startsWith('\x89PNG\r\n\x1A\n'),
  'image/webp': (head) =>
    startsWith('RIFF')(head) && startsWith('WEBP', 8)(head),
  'image/gif': startsWith('GIF8'),
  'image/svg+xml': isSvg,
  'video/mp4': startsWith('ftyp', 4),
  'video/quicktime': (head) =>
    ['ftyp', 'moov', 'wide', 'mdat', 'free'].some((box) =>
      startsWith(box, 4)(head),
    ),
  'video/webm': startsWith('\x1A\x45\xDF\xA3'),
  'application/pdf': startsWith('%PDF-'),
  'application/zip': isZip,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    isZip,
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': isZip,
  'application/vnd.openxmlformats-officedocument.presentationml.presentation':
    isZip,
};

export function looksLike(mimeType: string, head: Uint8Array) {
  return SIGNATURES[mimeType as MimeType]?.(head) ?? false;
}
