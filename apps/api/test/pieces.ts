import {
  assetSchema,
  pieceSchema,
  projectSchema,
  uploadSchema,
  type CreateFile,
  type PieceStatus,
} from '@trazzo/contracts';
import type { Team } from './people.js';
import type { FakeStorage } from './storage.js';

export const PNG = Buffer.from('\x89PNG\r\n\x1A\n', 'latin1');
export const pathOf = (url: string) => url.replace(/^.*\/(upload|view)\//, '');

/** Files and pieces made through the routes, as the web does. */
export function createPieces(storage: FakeStorage) {
  const announce = (team: Team, file: Partial<CreateFile> = {}) =>
    team.owner.post(`${team.path}/files`, {
      name: 'post.png',
      mimeType: 'image/png',
      sizeBytes: PNG.length,
      ...file,
    });

  async function upload(
    team: Team,
    file: Partial<CreateFile> = {},
    data = PNG,
  ) {
    const res = await announce(team, file).expect(201);
    const { fileId, uploadUrl } = uploadSchema.parse(res.body);
    storage.files.set(pathOf(uploadUrl), data);
    return { fileId, path: pathOf(uploadUrl) };
  }

  async function readyFile(team: Team, file: Partial<CreateFile> = {}) {
    const { fileId } = await upload(team, file);
    await team.owner.post(`/files/${fileId}/complete`, {}).expect(200);
    return fileId;
  }

  async function newPiece(
    team: Team,
    kind = 'creative',
    { project = {}, piece = {} }: { project?: object; piece?: object } = {},
  ) {
    const created = await team.owner
      .post(`${team.path}/projects`, { name: 'P', ...project })
      .expect(201);
    const projectId = projectSchema.parse(created.body).id;
    const res = await team.owner
      .post(`/projects/${projectId}/pieces`, {
        pieces: [{ kind, title: 'Post', ...piece }],
      })
      .expect(201);
    const { id } = pieceSchema.array().parse(res.body)[0];
    const path = `/pieces/${id}`;
    const read = async () =>
      pieceSchema.parse((await team.owner.get(path)).body);
    return {
      id,
      path,
      projectId,
      read,
      move: async (status: PieceStatus) => {
        const { revision } = await read();
        const to = { revision, status, afterId: null };
        await team.owner.post(`${path}/move`, to).expect(200);
      },
      write: async (revision: number, text: string) => {
        const paragraph = {
          type: 'paragraph',
          content: [{ type: 'text', text }],
        };
        const content = { type: 'doc', content: [paragraph] };
        await team.owner
          .put(`${path}/document`, { revision, content })
          .expect(200);
      },
      add: async (name = 'A', format?: string) => {
        const asset = { fileId: await readyFile(team), name, format };
        const res = await team.owner.post(`${path}/assets`, asset).expect(201);
        return assetSchema.parse(res.body);
      },
      assets: async () =>
        assetSchema
          .array()
          .parse((await team.owner.get(`${path}/assets`)).body),
    };
  }

  return { announce, upload, readyFile, newPiece };
}

export type Pieces = ReturnType<typeof createPieces>;
