import { HttpStatus, Injectable } from '@nestjs/common';
import type {
  CreateComment,
  CreateReview,
  CreateThread,
  MemberRole,
  Review,
  Thread,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import type { Session } from '../access/session.js';
import { DatabaseService } from '../database/database.service.js';
import type { Tx } from '../database/schema.js';
import { AppError } from '../errors/app-error.js';
import { editablePiece, readablePiece } from '../projects/piece-access.js';
import { requireActive } from '../projects/project-access.js';
import { notFound } from '../workspaces/roles.js';
import { decide, readReviews } from './decide.js';
import {
  addComment,
  deletedComment,
  readThreads,
  startThread,
} from './threads.js';

@Injectable()
export class ReviewsService {
  constructor(private readonly database: DatabaseService) {}

  reviews(session: Session, pieceId: string): Promise<Review[]> {
    return this.database.read(session, async (tx) => {
      await readablePiece(tx, pieceId, session.profileId);
      return readReviews(tx, pieceId);
    });
  }

  review(
    session: Session,
    pieceId: string,
    review: CreateReview,
  ): Promise<Review[]> {
    return this.as(session, async (tx) => {
      const context = await editablePiece(tx, pieceId, session.profileId);
      await decide(tx, context, review);
      return readReviews(tx, pieceId);
    });
  }

  threads(session: Session, pieceId: string): Promise<Thread[]> {
    return this.database.read(session, async (tx) => {
      await readablePiece(tx, pieceId, session.profileId);
      return readThreads(tx, { pieceId });
    });
  }

  comment(
    session: Session,
    pieceId: string,
    thread: CreateThread,
  ): Promise<Thread> {
    return this.as(session, async (tx) => {
      const { piece, project, where } = await readablePiece(
        tx,
        pieceId,
        session.profileId,
      );
      requireActive(project);
      const { id } = await startThread(tx, piece, where, thread);
      return readThread(tx, id);
    });
  }

  reply(
    session: Session,
    threadId: string,
    comment: CreateComment,
  ): Promise<Thread> {
    return this.inThread(session, threadId, 'viewer', async (tx, context) => {
      const { piece, where } = context;
      await addComment(tx, piece, where, threadId, comment);
    });
  }

  resolve(
    session: Session,
    threadId: string,
    resolved: boolean,
  ): Promise<Thread> {
    return this.inThread(session, threadId, 'editor', async (tx) => {
      await tx
        .updateTable('app.comment_threads')
        .set({
          resolved_at: resolved ? sql<Date>`now()` : null,
          resolved_by: resolved ? session.profileId : null,
        })
        .where('id', '=', threadId)
        .execute();
    });
  }

  edit(session: Session, commentId: string, body: string): Promise<Thread> {
    return this.ownComment(session, commentId, { body });
  }

  async delete(session: Session, commentId: string): Promise<void> {
    await this.ownComment(session, commentId, 'delete');
  }

  private async ownComment(
    session: Session,
    commentId: string,
    change: { body: string } | 'delete',
  ): Promise<Thread> {
    const comment = await this.as(session, (tx) =>
      tx
        .selectFrom('app.comments')
        .where('id', '=', commentId)
        .select(['thread_id', 'actor_profile_id', 'deleted_at'])
        .executeTakeFirst(),
    );
    if (!comment) throw notFound('Comment');
    const threadId = comment.thread_id;
    return this.inThread(session, threadId, 'viewer', async (tx) => {
      if (comment.actor_profile_id !== session.profileId) {
        throw new AppError(
          HttpStatus.FORBIDDEN,
          'permission.denied',
          'Only its author can change it',
        );
      }
      if (comment.deleted_at) throw deletedComment();
      await tx
        .updateTable('app.comments')
        .set(
          change === 'delete'
            ? { deleted_at: sql<Date>`now()` }
            : { body: change.body, edited_at: sql<Date>`now()` },
        )
        .where('id', '=', commentId)
        .execute();
    });
  }

  private inThread(
    session: Session,
    threadId: string,
    least: MemberRole,
    run: (
      tx: Tx,
      context: Awaited<ReturnType<typeof readablePiece>>,
    ) => Promise<void>,
  ): Promise<Thread> {
    return this.as(session, async (tx) => {
      const { pieceId } = await readThread(tx, threadId);
      const context = await readablePiece(
        tx,
        pieceId,
        session.profileId,
        least,
      );
      requireActive(context.project);
      await run(tx, context);
      return readThread(tx, threadId);
    });
  }

  private as<T>({ profileId }: Session, run: (tx: Tx) => Promise<T>) {
    return this.database.actAs({ role: 'app_member', profileId }, run);
  }
}

async function readThread(tx: Tx, id: string) {
  const threads = await readThreads(tx, { id });
  if (threads.length === 0) throw notFound('Thread');
  return threads[0];
}
