import type {
  DocumentContent,
  DocumentNode,
  Locale,
  Illustration,
  PieceKind,
  PieceStatus,
  ProjectTemplate,
} from '@trazzo/contracts';

/** In Spanish and in English. */
export type Text = readonly [es: string, en: string];
export const inLocale = ([es, en]: Text, locale: Locale) =>
  locale === 'es' ? es : en;

/** The team of the demo. They cannot sign in: nobody is behind them. */
export const TEAM = {
  julia: { id: 'de300000-0000-4000-8000-000000000001', name: 'Julia Sáenz' },
  tomas: { id: 'de300000-0000-4000-8000-000000000002', name: 'Tomás Vega' },
  sofia: { id: 'de300000-0000-4000-8000-000000000003', name: 'Sofía Ríos' },
  bruno: { id: 'de300000-0000-4000-8000-000000000004', name: 'Bruno Silva' },
  renata: { id: 'de300000-0000-4000-8000-000000000005', name: 'Renata Luna' },
} as const;
/** The visitor is the owner. */
export type Member = keyof typeof TEAM | 'visitor';
export const VISITOR: { name: string; job: Text } = {
  name: 'Inés Robles',
  job: ['Directora creativa', 'Creative director'],
};
export const CLIENT = { name: 'Laura Méndez', email: 'laura@example.com' };
export const WORKSPACE: Text = ['Equipo de marketing', 'Marketing team'];

type Image = {
  width: number;
  height: number;
  /** One size when there is no text in it. */
  bytes: number | Record<Locale, number>;
};
/** In apps/api/demo. `pnpm --filter api demo:upload` takes them to Storage. */
export const IMAGES = {
  'spring-feed': { width: 1080, height: 1080, bytes: { es: 77636, en: 75329 } },
  'spring-story': {
    width: 1080,
    height: 1920,
    bytes: { es: 112239, en: 110927 },
  },
  'gift-feed': { width: 1080, height: 1080, bytes: { es: 63991, en: 60525 } },
  'product-cup': { width: 1200, height: 900, bytes: 43812 },
  'product-bag': { width: 1200, height: 900, bytes: 28482 },
  logo: { width: 1000, height: 1000, bytes: 32382 },
} satisfies Record<string, Image>;
export type ImageName = keyof typeof IMAGES;

/** Where an image is, both in apps/api/demo and in Storage. */
export function imagePath(name: ImageName, locale: Locale) {
  const folder = typeof IMAGES[name].bytes === 'number' ? '' : `${locale}/`;
  return `demo/${folder}${name}.png`;
}

export const KIT: {
  name: string;
  logo: ImageName;
  colors: { name: Text; hex: string }[];
  voice: Text;
} = {
  name: 'Monte',
  logo: 'logo',
  colors: [
    { name: ['Café', 'Coffee'], hex: '#4A2E20' },
    { name: ['Barro', 'Clay'], hex: '#B4532A' },
    { name: ['Crema', 'Cream'], hex: '#EFE3D0' },
    { name: ['Hoja', 'Leaf'], hex: '#5E7A55' },
  ],
  voice: [
    'Cercano y tranquilo. Frases cortas, de tú. Habla de cómo se siente la mañana, no de datos técnicos.',
    'Warm and calm. Short sentences. It talks about how the morning feels, not about technical data.',
  ],
};

type DemoPiece = {
  kind: PieceKind;
  title: Text;
  summary?: Text;
  status: PieceStatus;
  assignee?: Member;
  /** Days from today. */
  startsIn?: number;
  dueIn?: number;
  cost?: number;
  text?: Text[];
  assets?: { name: Text; format?: string; image: ImageName }[];
  /** How many of its variations the client approved. All, if it is approved. */
  approved?: number;
  comments?: { from: Member | 'client'; body: Text; shared?: boolean }[];
};
type DemoProject = {
  name: Text;
  template: ProjectTemplate;
  cover: Illustration;
  lead: Member;
  dueIn: number;
  budget?: number;
  forClient?: boolean;
  pieces: DemoPiece[];
};

/** The first one is the one the client sees. */
export const PROJECTS: DemoProject[] = [
  {
    name: ['Lanzamiento de primavera', 'Spring launch'],
    template: 'launch',
    cover: { key: 'cup', background: 'sage' },
    lead: 'visitor',
    dueIn: 60,
    budget: 24_000_00,
    forClient: true,
    pieces: [
      {
        kind: 'brief',
        title: ['Concepto de la colección', 'Collection concept'],
        status: 'delivered',
        assignee: 'bruno',
        startsIn: -30,
        dueIn: -18,
        cost: 2_500_00,
        text: [
          ['# Luz suave, cosas que duran', '# Soft light, things that last'],
          [
            'La primavera de Monte no llega con ruido. Llega con una taza en la ventana y diez minutos sin prisa.',
            'Spring at Monte does not arrive with noise. It arrives with a cup by the window and ten slow minutes.',
          ],
        ],
      },
      {
        kind: 'files',
        title: ['Logo de la colección', 'Collection logo'],
        status: 'approved',
        assignee: 'tomas',
        startsIn: -22,
        dueIn: -9,
        cost: 5_000_00,
        assets: [{ name: ['Logo Monte', 'Monte logo'], image: 'logo' }],
      },
      {
        kind: 'creative',
        title: ['Fotos de producto', 'Product photos'],
        summary: [
          'Taza y bolsa, con luz de mañana',
          'Cup and bag, morning light',
        ],
        status: 'approved',
        assignee: 'renata',
        startsIn: -20,
        dueIn: -6,
        cost: 9_500_00,
        assets: [
          {
            name: ['Taza', 'Cup'],
            format: 'Banner',
            image: 'product-cup',
          },
          {
            name: ['Bolsa', 'Bag'],
            format: 'Banner',
            image: 'product-bag',
          },
        ],
      },
      {
        kind: 'brief',
        title: ['Lanzamiento, brief creativo', 'Launch, creative brief'],
        status: 'in_review',
        assignee: 'sofia',
        startsIn: -8,
        dueIn: 5,
        text: [
          ['# Objetivo', '# Goal'],
          [
            'Lanzar la colección de primavera con una sola historia en redes, email y landing. Meta: 600 pedidos en la primera semana.',
            'Launch the spring collection with a single story across social, email and landing page. Goal: 600 orders in the first week.',
          ],
          ['# Audiencia', '# Audience'],
          [
            'Clientes activos y suscriptores que ya conocen la marca y compran en temporada.',
            'Active customers and subscribers who already know the brand and buy in season.',
          ],
          ['# Mensaje clave', '# Key message'],
          [
            'Temporada nueva, luz suave: piezas para vivirlas.',
            'New season, soft light: pieces to live with.',
          ],
        ],
        comments: [
          {
            from: 'julia',
            body: [
              '¿La meta incluye ventas de mayoreo?',
              'Does the goal include wholesale?',
            ],
          },
          {
            from: 'visitor',
            body: ['Solo la tienda en línea.', 'Only the online store.'],
          },
        ],
      },
      {
        kind: 'creative',
        title: ['Set principal de creativos', 'Main creative set'],
        summary: ['Feed y Story', 'Feed and Story'],
        status: 'in_review',
        assignee: 'sofia',
        startsIn: -5,
        dueIn: 9,
        cost: 4_000_00,
        approved: 1,
        assets: [
          {
            name: ['Temporada nueva 01', 'New season 01'],
            format: 'Feed',
            image: 'spring-feed',
          },
          {
            name: ['Luz suave 01', 'Soft light 01'],
            format: 'Story',
            image: 'spring-story',
          },
        ],
        comments: [
          {
            from: 'client',
            shared: true,
            body: [
              'Me encanta la primera. En la Story, ¿el botón puede ir más arriba?',
              'I love the first one. In the Story, can the button go higher?',
            ],
          },
        ],
      },
      {
        kind: 'copy',
        title: ['Textos de la landing', 'Landing page copy'],
        summary: [
          'Portada, 3 bloques y preguntas',
          'Hero, 3 blocks and questions',
        ],
        status: 'draft',
        assignee: 'julia',
        startsIn: -1,
        dueIn: 16,
        text: [
          ['# Temporada nueva, luz suave', '# New season, soft light'],
          [
            'Piezas para vivirlas todos los días.',
            'Pieces to live with every day.',
          ],
        ],
      },
      {
        kind: 'files',
        title: ['Kit de prensa', 'Press kit'],
        status: 'draft',
        assignee: 'visitor',
        startsIn: 14,
        dueIn: 40,
      },
    ],
  },
  {
    name: ['Guía de regalos', 'Gift guide'],
    template: 'social',
    cover: { key: 'gift', background: 'rose' },
    lead: 'renata',
    dueIn: 12,
    budget: 9_000_00,
    pieces: [
      {
        kind: 'creative',
        title: ['Regala calma', 'Give calm'],
        status: 'delivered',
        assignee: 'renata',
        startsIn: -25,
        dueIn: -10,
        cost: 3_200_00,
        assets: [
          {
            name: ['Regala calma 01', 'Give calm 01'],
            format: 'Feed',
            image: 'gift-feed',
          },
        ],
      },
      {
        kind: 'copy',
        title: ['Calendario del mes', 'Monthly calendar'],
        status: 'approved',
        assignee: 'julia',
        startsIn: -15,
        dueIn: 2,
        text: [
          ['# Semana 1', '# Week 1'],
          [
            'Lunes: la guía completa. Jueves: tres regalos para quien madruga.',
            'Monday: the full guide. Thursday: three gifts for early risers.',
          ],
          ['# Semana 2', '# Week 2'],
          [
            'Martes: cómo envolver una bolsa de café. Viernes: último día de envíos.',
            'Tuesday: how to wrap a bag of coffee. Friday: last day to ship.',
          ],
        ],
      },
    ],
  },
  {
    name: ['Identidad Estudio Nopal', 'Nopal Studio identity'],
    template: 'identity',
    cover: { key: 'stamp', background: 'oat' },
    lead: 'tomas',
    dueIn: 80,
    pieces: [
      {
        kind: 'brief',
        title: ['Brief', 'Brief'],
        status: 'draft',
        assignee: 'tomas',
        dueIn: 10,
        text: [
          [
            'Un estudio de cerámica que quiere dejar de parecer una tienda de recuerdos.',
            'A ceramics studio that wants to stop looking like a souvenir shop.',
          ],
        ],
      },
      {
        kind: 'creative',
        title: ['Logo', 'Logo'],
        status: 'draft',
        startsIn: 10,
        dueIn: 35,
      },
      {
        kind: 'files',
        title: ['Guía de marca', 'Brand guide'],
        status: 'draft',
        startsIn: 35,
        dueIn: 70,
      },
    ],
  },
];

export const CHAT: { question: Text; answer: Text } = {
  question: ['¿Qué falta para el lanzamiento?', 'What is left for the launch?'],
  answer: [
    'Quedan cuatro piezas. El brief creativo y el set principal están en revisión; los textos de la landing y el kit de prensa siguen en borrador. Lo más urgente es el brief: de él salen los textos.',
    'Four pieces are left. The creative brief and the main set are in review; the landing page copy and the press kit are still drafts. The most urgent one is the brief: the copy depends on it.',
  ],
};

/** A line that begins with # is a heading. */
export function toContent(lines: Text[], locale: Locale): DocumentContent {
  const content = lines.map((line): DocumentNode => {
    const text = inLocale(line, locale);
    return text.startsWith('# ')
      ? {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: text.slice(2) }],
        }
      : { type: 'paragraph', content: [{ type: 'text', text }] };
  });
  return { type: 'doc', content };
}
