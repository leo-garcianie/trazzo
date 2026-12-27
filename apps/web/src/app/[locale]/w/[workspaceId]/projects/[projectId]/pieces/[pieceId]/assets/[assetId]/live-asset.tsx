'use client';

import {
  assetSchema,
  threadSchema,
  type Asset,
  type Thread,
} from '@trazzo/contracts';
import { useLiveProject } from '../../../../_pieces/use-live-project';

/** What other people say or decide while someone looks at a file. */
export function LiveAsset({
  pieceId,
  projectId,
  assets,
  threads,
}: {
  pieceId: string;
  projectId: string;
  assets: Asset[];
  threads: Thread[];
}) {
  useLiveProject(
    projectId,
    {
      'piece.changed': ({ id }) => id === pieceId,
      'thread.changed': (change) => change.pieceId === pieceId,
    },
    [
      {
        path: `/pieces/${pieceId}/assets`,
        schema: assetSchema.array(),
        data: assets,
      },
      {
        path: `/pieces/${pieceId}/threads`,
        schema: threadSchema.array(),
        data: threads,
      },
    ],
  );
  return null;
}
