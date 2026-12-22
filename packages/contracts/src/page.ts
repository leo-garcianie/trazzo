import { z } from 'zod';

/** Send `nextCursor` back as `cursor` for the next page. Null: no more. */
export const pageOf = <T extends z.ZodType>(item: T) =>
  z.strictObject({ items: z.array(item), nextCursor: z.string().nullable() });

export const pageQuerySchema = z.strictObject({
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type Page<T> = { items: T[]; nextCursor: string | null };
export type PageQuery = z.infer<typeof pageQuerySchema>;
