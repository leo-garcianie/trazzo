import { z } from 'zod';
import { fileSchema } from './asset.js';
import { pieceSchema } from './piece.js';
import { projectSchema } from './project.js';

const projectNameSchema = projectSchema.pick({ id: true, name: true });

export const foundFileSchema = z.strictObject({
  file: fileSchema,
  piece: pieceSchema.pick({ id: true, title: true }),
  project: projectNameSchema,
});

export const homeSchema = z.strictObject({
  // The ones that changed last. Empty in a new workspace.
  projects: z.array(projectSchema),
  // Pieces in review, the ones due first at the top.
  toReview: z.array(
    z.strictObject({ piece: pieceSchema, project: projectNameSchema }),
  ),
  files: z.array(foundFileSchema),
});

export const searchQuerySchema = z.strictObject({
  q: z.string().trim().min(2).max(100),
});
export const searchResultsSchema = z.strictObject({
  projects: z.array(
    projectSchema.pick({ id: true, name: true, cover: true, state: true }),
  ),
  pieces: z.array(
    z.strictObject({
      piece: pieceSchema.pick({
        id: true,
        title: true,
        kind: true,
        status: true,
      }),
      project: projectNameSchema,
      // The text around what was found, when it was inside the piece.
      excerpt: z.string().nullable(),
    }),
  ),
  files: z.array(foundFileSchema),
});

export type FoundFile = z.infer<typeof foundFileSchema>;
export type Home = z.infer<typeof homeSchema>;
export type SearchQuery = z.infer<typeof searchQuerySchema>;
export type SearchResults = z.infer<typeof searchResultsSchema>;
