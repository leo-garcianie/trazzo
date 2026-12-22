import type { Asset } from '@trazzo/contracts';
import type { Tx } from '../database/schema.js';
import { toFile } from '../files/files.service.js';
import { toPerson } from '../projects/person.js';

/** Each variation or file with its versions, the current one first. */
export async function readAssets(
  tx: Tx,
  filter: { pieceId: string } | { ids: string[] },
): Promise<Asset[]> {
  if ('ids' in filter && filter.ids.length === 0) return [];
  const assets = await tx
    .selectFrom('app.assets')
    .where((eb) =>
      'ids' in filter
        ? eb('id', 'in', filter.ids)
        : eb('piece_id', '=', filter.pieceId),
    )
    .orderBy('position')
    .orderBy('id')
    .select(['id', 'piece_id', 'name', 'format', 'status'])
    .execute();
  if (assets.length === 0) return [];
  const ids = assets.map(({ id }) => id);
  const versions = await tx
    .selectFrom('app.asset_versions as v')
    .innerJoin('app.files as f', 'f.id', 'v.file_id')
    .leftJoin('app.profiles as u', 'u.id', 'v.created_by')
    .where('v.asset_id', 'in', ids)
    .orderBy('v.number', 'desc')
    .select([
      'v.id as version_id',
      'v.asset_id',
      'v.number',
      'v.created_by',
      'v.created_at',
      'u.full_name',
      'f.id',
      'f.name',
      'f.mime_type',
      'f.size_bytes',
      'f.width',
      'f.height',
    ])
    .execute();
  return assets.map(({ piece_id, ...asset }) => ({
    ...asset,
    pieceId: piece_id,
    versions: versions
      .filter(({ asset_id }) => asset_id === asset.id)
      .map((version) => ({
        id: version.version_id,
        number: version.number,
        file: toFile(version),
        createdBy: toPerson(version.created_by, version.full_name),
        createdAt: version.created_at.toISOString(),
      })),
  }));
}
