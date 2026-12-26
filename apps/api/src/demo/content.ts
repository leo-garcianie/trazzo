import type {
  DocumentContent,
  DocumentNode,
  Locale,
  Illustration,
  PieceKind,
  PieceStatus,
  ProjectTemplate,
} from '@trazzo/contracts';

/** In Spanish and in English, or the same for everyone. */
export type Text = string | readonly [es: string, en: string];
export const inLocale = (text: Text, locale: Locale) =>
  typeof text === 'string' ? text : text[locale === 'es' ? 0 : 1];

/** Everything a workspace is filled with. See fill-workspace.ts. */
export type Content = {
  workspace: Text;
  /** Without it, the one of every new workspace. */
  currency?: string;
  owner: { name: string; job: Text; photo?: string };
  team: Record<string, Person>;
  client: { name: string; email: string };
  kits: Record<string, Kit>;
  /** The first one is the one the client sees. */
  projects: ProjectContent[];
  /** About the first project. */
  chat: { question: Text; answer: Text };
};
/** They cannot sign in: nobody is behind them. `photo` is a path. */
type Person = { id: string; name: string; job?: Text; photo?: string };
/** A name in `team`, or "owner". */
type Member = string;
export type Kit = {
  name: string;
  logo?: string;
  colors: { name: Text; hex: string }[];
  voice: Text;
};

type PieceContent = {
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
  assets?: { name: Text; format?: string; image: string }[];
  /** How many of its variations the client approved. All, if it is approved. */
  approved?: number;
  comments?: {
    /** Or "client". */
    from: Member;
    body: Text;
    shared?: boolean;
  }[];
};
export type ProjectContent = {
  name: Text;
  template: ProjectTemplate;
  cover: Illustration;
  /** An image that takes the place of the cover, once there is one. */
  photo?: string;
  lead: Member;
  kit?: string;
  /** Days since it was created. */
  age?: number;
  dueIn: number;
  budget?: number;
  forClient?: boolean;
  pieces: PieceContent[];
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

/** An image that is already in Storage. */
export type StoredImage = {
  path: string;
  width: number;
  height: number;
  sizeBytes: number;
};
/** What each visitor gets a copy of. The tests have their own. */
export abstract class DemoContent {
  abstract readonly content: Content;
  abstract image(name: string, locale: Locale): StoredImage;
}
