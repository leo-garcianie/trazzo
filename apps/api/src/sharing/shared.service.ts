import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import type {
  ClientIdentity,
  CreateReview,
  CreateSharedThread,
  FileUrl,
  SharedPiece,
  SharedPieceDetail,
  SharedProject,
} from '@trazzo/contracts';
import { shareUnavailable, type Share } from '../access/share.js';
import type { Where } from '../activity/record.js';
import { readAssets } from '../assets/read-assets.js';
import { DatabaseService } from '../database/database.service.js';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { FilesService, findFile } from '../files/files.service.js';
import { toCover } from '../projects/cover.js';
import { lockPiece, type LockedPiece } from '../projects/piece-access.js';
import { requireActive } from '../projects/project-access.js';
import { decide, readReviews } from '../reviews/decide.js';
import { addComment, readThreads, startThread } from '../reviews/threads.js';
import { notFound } from '../workspaces/roles.js';

const PIECE = [
  'id',
  'kind',
  'title',
  'summary',
  'status',
  'due_on',
  'updated_at',
] as const;

/**
 * What a client can do with their link. First it looks as the client, so the
 * row permissions decide what exists for them. Names of the team and changes
 * of status are out of their reach: that part runs as the service, only on
 * the piece they were allowed to see.
 */
@Injectable()
export class SharedService {
  constructor(
    private readonly database: DatabaseService,
    private readonly files: FilesService,
  ) {}

  async project(share: Share): Promise<SharedProject> {
    const { project, pieces, client } = await this.asClient(
      share,
      async (tx) => ({
        project: await sharedProject(tx),
        client: await tx
          .selectFrom('app.clients')
          .select(['name', 'email'])
          .executeTakeFirst(),
        pieces: await tx
          .selectFrom('app.pieces')
          .orderBy('status')
          .orderBy('position')
          .orderBy('id')
          .select(PIECE)
          .execute(),
      }),
    );
    const workspace = await this.asService((tx) =>
      tx
        .selectFrom('app.workspaces')
        .where('id', '=', project.workspace_id)
        .select('name')
        .executeTakeFirstOrThrow(),
    );
    return {
      id: project.id,
      name: project.name,
      cover: toCover(project),
      dueOn: project.due_on,
      workspaceName: workspace.name,
      locale: project.locale,
      archived: project.archived_at !== null,
      client: client ?? null,
      pieces: pieces.map(toSharedPiece),
    };
  }

  async piece(share: Share, pieceId: string): Promise<SharedPieceDetail> {
    const { piece, document } = await this.asClient(share, async (tx) => {
      await sharedProject(tx);
      return {
        piece: await visiblePiece(tx, pieceId),
        document: await tx
          .selectFrom('app.documents')
          .where('piece_id', '=', pieceId)
          .select(['content', 'revision'])
          .executeTakeFirst(),
      };
    });
    return this.asService(async (tx) => ({
      piece: toSharedPiece(piece),
      document: document ?? null,
      assets: await readAssets(tx, { pieceId }),
      threads: await readThreads(tx, { pieceId, onlyShared: true }),
      reviews: await sharedReviews(tx, pieceId),
    }));
  }

  /** Returns the id to remember them by. */
  async identify(
    { linkId }: Share,
    { name, email }: ClientIdentity,
  ): Promise<string> {
    const clientId = randomUUID();
    await this.asClient({ linkId, clientId }, async (tx) => {
      await sharedProject(tx);
      await tx
        .insertInto('app.clients')
        .values({ id: clientId, share_link_id: linkId, name, email })
        .execute();
    });
    return clientId;
  }

  async comment(
    share: Share,
    pieceId: string,
    thread: CreateSharedThread,
  ): Promise<SharedPieceDetail> {
    await this.act(share, pieceId, async (tx, { piece, where }) => {
      await startThread(tx, piece, where, {
        ...thread,
        visibility: 'shared',
        mentions: [],
      });
    });
    return this.piece(share, pieceId);
  }

  async reply(
    share: Share,
    threadId: string,
    body: string,
  ): Promise<SharedPieceDetail> {
    const thread = await this.asClient(share, (tx) =>
      tx
        .selectFrom('app.comment_threads')
        .where('id', '=', threadId)
        .select('piece_id')
        .executeTakeFirst(),
    );
    if (!thread) throw notFound('Thread');
    const pieceId = thread.piece_id;
    await this.act(share, pieceId, async (tx, { piece, where }) => {
      await addComment(tx, piece, where, threadId, { body, mentions: [] });
    });
    return this.piece(share, pieceId);
  }

  async review(
    share: Share,
    pieceId: string,
    review: CreateReview,
  ): Promise<SharedPieceDetail | null> {
    await this.act(share, pieceId, (tx, context) =>
      decide(tx, context, review),
    );
    // Asking for changes sends it back to the drafts, out of their sight.
    return this.piece(share, pieceId).catch((error: unknown) => {
      if (error instanceof AppError && error.code === 'resource.not_found') {
        return null;
      }
      throw error;
    });
  }

  async fileUrl(share: Share, id: string, download: boolean): Promise<FileUrl> {
    const file = await this.asClient(share, (tx) => findFile(tx, id));
    return this.files.link(file, download);
  }

  /** Something signed by the client about a piece they can see. */
  private async act(
    share: Share,
    pieceId: string,
    run: (
      tx: Tx,
      context: {
        piece: LockedPiece;
        project: { requiresClientApproval: boolean };
        where: Where;
      },
    ) => Promise<unknown>,
  ) {
    const { clientId } = share;
    const project = await this.asClient(share, async (tx) => {
      const found = await sharedProject(tx);
      await visiblePiece(tx, pieceId);
      // The cookie may be from someone whose link is no longer this one.
      const client = await tx
        .selectFrom('app.clients')
        .select('id')
        .executeTakeFirst();
      if (!client) throw identityRequired();
      return found;
    });
    requireActive({ archivedAt: project.archived_at });
    await this.asService(async (tx) => {
      const piece = await lockPiece(tx, pieceId);
      // It may have changed since they looked.
      if (piece.status === 'draft' || piece.deleted_at) throw notFound('Piece');
      const where = {
        workspaceId: project.workspace_id,
        projectId: project.id,
        pieceId,
        clientId: clientId!,
      };
      const { requires_client_approval: requiresClientApproval } = project;
      await run(tx, { piece, project: { requiresClientApproval }, where });
    });
  }

  private asClient<T>(
    { linkId, clientId }: Share,
    run: (tx: Tx) => Promise<T>,
  ) {
    return this.database.actAs(
      { role: 'app_client', linkId, clientId: clientId ?? '' },
      run,
    );
  }

  private asService<T>(run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_service' }, run);
  }
}

/** The project of the link. A link that stopped working has none. */
async function sharedProject(tx: Tx) {
  const project = await tx
    .selectFrom('app.projects as p')
    .innerJoin('app.share_links as l', 'l.project_id', 'p.id')
    .select([
      'p.id',
      'p.workspace_id',
      'p.name',
      'p.cover_key',
      'p.background_key',
      'p.cover_file_id',
      'p.due_on',
      'p.requires_client_approval',
      'p.archived_at',
      'l.locale',
    ])
    .executeTakeFirst();
  if (!project) throw shareUnavailable();
  return project;
}

async function visiblePiece(tx: Tx, id: string) {
  const piece = await tx
    .selectFrom('app.pieces')
    .where('id', '=', id)
    .select(PIECE)
    .executeTakeFirst();
  if (!piece) throw notFound('Piece');
  return piece;
}

function toSharedPiece(
  piece: Awaited<ReturnType<typeof visiblePiece>>,
): SharedPiece {
  return {
    id: piece.id,
    kind: piece.kind,
    title: piece.title,
    summary: piece.summary,
    status: piece.status,
    dueOn: piece.due_on,
    updatedAt: piece.updated_at.toISOString(),
  };
}

/** Without saying that there is an internal conversation about one. */
async function sharedReviews(tx: Tx, pieceId: string) {
  const reviews = await readReviews(tx, pieceId);
  return reviews.map((review) =>
    review.author.kind === 'client' ? review : { ...review, threadId: null },
  );
}

function identityRequired() {
  return new AppError(
    HttpStatus.FORBIDDEN,
    'share.identity_required',
    'Say who you are first',
  );
}
