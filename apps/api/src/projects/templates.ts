import type {
  Illustration,
  Locale,
  PieceKind,
  ProjectTemplate,
} from '@trazzo/contracts';

type Template = {
  cover: Illustration;
  pieces: { kind: PieceKind; title: Record<Locale, string> }[];
};

const brief = { kind: 'brief', title: { es: 'Brief', en: 'Brief' } } as const;

/** The cover and the pieces a project starts with. */
export const TEMPLATES: Record<ProjectTemplate, Template> = {
  identity: {
    cover: { key: 'stamp', background: 'sage' },
    pieces: [
      brief,
      { kind: 'creative', title: { es: 'Logo', en: 'Logo' } },
      { kind: 'files', title: { es: 'Guía de marca', en: 'Brand guide' } },
    ],
  },
  launch: {
    cover: { key: 'megaphone', background: 'rose' },
    pieces: [
      brief,
      { kind: 'copy', title: { es: 'Textos', en: 'Copy' } },
      { kind: 'creative', title: { es: 'Imágenes', en: 'Images' } },
    ],
  },
  social: {
    cover: { key: 'phone', background: 'oat' },
    pieces: [
      {
        kind: 'copy',
        title: { es: 'Calendario del mes', en: 'Monthly calendar' },
      },
    ],
  },
  blank: { cover: { key: 'sketch', background: 'oat' }, pieces: [] },
};
