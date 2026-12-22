import type { Locale, PieceKind, ProjectTemplate } from '@trazzo/contracts';

type Template = {
  pieces: { kind: PieceKind; title: Record<Locale, string> }[];
};

const brief = { kind: 'brief', title: { es: 'Brief', en: 'Brief' } } as const;

/** The pieces a project starts with. */
export const TEMPLATES: Record<ProjectTemplate, Template> = {
  identity: {
    pieces: [
      brief,
      { kind: 'creative', title: { es: 'Logo', en: 'Logo' } },
      { kind: 'files', title: { es: 'Guía de marca', en: 'Brand guide' } },
    ],
  },
  launch: {
    pieces: [
      brief,
      { kind: 'copy', title: { es: 'Textos', en: 'Copy' } },
      { kind: 'creative', title: { es: 'Imágenes', en: 'Images' } },
    ],
  },
  social: {
    pieces: [
      {
        kind: 'copy',
        title: { es: 'Calendario del mes', en: 'Monthly calendar' },
      },
    ],
  },
  blank: { pieces: [] },
};
