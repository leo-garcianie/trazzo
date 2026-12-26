import 'server-only';
import {
  sharedPieceDetailSchema,
  sharedProjectSchema,
} from '@trazzo/contracts';
import { cache } from 'react';
import { api } from './api';

/** What a client sees with their link. If it does not work, it is not found. */
export const getSharedProject = cache((share: string) =>
  api('/shared/project', sharedProjectSchema, { share }),
);

export const getSharedPiece = cache((share: string, id: string) =>
  api(`/shared/pieces/${id}`, sharedPieceDetailSchema, { share }),
);
