'use client';

import type { CreateReview, CreateThread } from '@trazzo/contracts';
import { createContext, useContext } from 'react';
import { send } from '@/browser/api';

/** Each answers null, or the code of what went wrong. */
export type ReviewApi = {
  /** Whoever has the link of a client, instead of an account. */
  isClient: boolean;
  comment: (
    pieceId: string,
    thread: Pick<CreateThread, 'body' | 'visibility'> & {
      anchor?: CreateThread['anchor'];
    },
  ) => Promise<string | null>;
  reply: (threadId: string, body: string) => Promise<string | null>;
  review: (pieceId: string, review: CreateReview) => Promise<string | null>;
};

const TEAM: ReviewApi = {
  isClient: false,
  comment: (pieceId, thread) =>
    send('POST', `/pieces/${pieceId}/threads`, thread),
  reply: (threadId, body) =>
    send('POST', `/threads/${threadId}/comments`, { body }),
  review: (pieceId, review) =>
    send('POST', `/pieces/${pieceId}/reviews`, review),
};

/** The team and the client see the same, and tell it to different places. */
export const ReviewApiContext = createContext(TEAM);
export const useReviewApi = () => useContext(ReviewApiContext);
