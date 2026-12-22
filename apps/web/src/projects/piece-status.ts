import type { PieceStatus } from '@trazzo/contracts';
import type { ChipTone } from '@/components/chip/chip';

export const PIECE_TONES = {
  draft: 'draft',
  in_review: 'review',
  approved: 'good',
  delivered: 'done',
} satisfies Record<PieceStatus, ChipTone>;
