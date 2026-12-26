'use client';

import { useLiveProject } from '../../../../_pieces/use-live-project';

/** What other people say or decide while someone looks at a file. */
export function LiveAsset({
  pieceId,
  projectId,
}: {
  pieceId: string;
  projectId: string;
}) {
  useLiveProject(projectId, {
    'piece.changed': ({ id }) => id === pieceId,
    'thread.changed': (change) => change.pieceId === pieceId,
  });
  return null;
}
