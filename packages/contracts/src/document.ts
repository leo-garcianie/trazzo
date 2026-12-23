import { z } from 'zod';
import { personSchema, projectSchema } from './project.js';
import { pieceSchema } from './piece.js';

/** The format of the editor (Tiptap), with only what Trazzo can show. */
export type DocumentNode = {
  type: (typeof BLOCKS)[number];
  attrs?: Record<string, unknown>;
  content?: DocumentNode[];
  marks?: z.infer<typeof markSchema>[];
  text?: string;
};
export type DocumentContent = { type: 'doc'; content: DocumentNode[] };

const BLOCKS = [
  ...['paragraph', 'heading', 'blockquote', 'horizontalRule', 'hardBreak'],
  ...['bulletList', 'orderedList', 'listItem', 'taskList', 'taskItem'],
  ...['table', 'tableRow', 'tableHeader', 'tableCell'],
  ...['image', 'text'],
] as const;

const markSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.enum(['bold', 'italic', 'underline', 'strike', 'code']),
  }),
  z.strictObject({
    type: z.literal('link'),
    // Never "javascript:", which would run in the page of whoever clicks.
    attrs: z.looseObject({ href: z.string().regex(/^(https?:\/\/|mailto:)/i) }),
  }),
]);

const nodeSchema: z.ZodType<DocumentNode> = z.lazy(() =>
  z.strictObject({
    type: z.enum(BLOCKS),
    attrs: z.record(z.string(), z.json()).optional(),
    content: z.array(nodeSchema).optional(),
    marks: z.array(markSchema).optional(),
    text: z.string().optional(),
  }),
);

export const documentContentSchema: z.ZodType<DocumentContent> = z.strictObject(
  { type: z.literal('doc'), content: z.array(nodeSchema) },
);

/** What is in each line. Everything that is not a text is a line break. */
export function textLines(content: DocumentContent): DocumentNode[][] {
  const lines: DocumentNode[][] = [];
  const visit = (node: DocumentNode | DocumentContent) => {
    const children = node.content ?? [];
    if (children.some(({ type }) => type === 'text' || type === 'hardBreak')) {
      lines.push(children);
      return;
    }
    children.forEach(visit);
  };
  visit(content);
  return lines;
}

/**
 * The plain text, one line per block. Comments on a fragment count letters
 * over this text, so the web and the API must read it the same way.
 */
export const plainText = (content: DocumentContent): string =>
  textLines(content)
    .map((line) => line.map(({ text }) => text ?? '\n').join(''))
    .join('\n');

/** Without words or images there is nothing to read. */
export function isBlank(content: DocumentContent): boolean {
  const hasImage = ({ type, content = [] }: DocumentNode): boolean =>
    type === 'image' || content.some(hasImage);
  return !plainText(content).trim() && !content.content.some(hasImage);
}

export const documentSchema = z.strictObject({
  pieceId: z.uuid(),
  content: documentContentSchema,
  // Goes up with every save. Send it back to save again.
  revision: z.int(),
  updatedBy: personSchema,
  updatedAt: z.iso.datetime(),
  // Who is writing now. Everyone else can only read.
  editing: personSchema.nullable(),
});

export const saveDocumentSchema = z.strictObject({
  revision: z.int().positive(),
  content: documentContentSchema,
});

export const documentVersionSchema = z.strictObject({
  id: z.uuid(),
  number: z.int(),
  createdBy: personSchema,
  createdAt: z.iso.datetime(),
  restoredFrom: z.int().nullable(),
});

export const documentVersionDetailSchema = documentVersionSchema.extend({
  content: documentContentSchema,
});

export const briefSchema = z.strictObject({
  piece: pieceSchema,
  project: projectSchema.pick({ id: true, name: true, cover: true }),
  excerpt: z.string(),
  updatedAt: z.iso.datetime(),
});

export type Document = z.infer<typeof documentSchema>;
export type SaveDocument = z.infer<typeof saveDocumentSchema>;
export type DocumentVersion = z.infer<typeof documentVersionSchema>;
export type DocumentVersionDetail = z.infer<typeof documentVersionDetailSchema>;
export type Brief = z.infer<typeof briefSchema>;
