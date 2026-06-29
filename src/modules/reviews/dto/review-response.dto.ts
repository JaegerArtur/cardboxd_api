import type { Review, User } from '../../../../generated/prisma/client';

export interface ReviewAuthor {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

/** Review exposta na API (omite o controle interno de soft delete). */
export type ReviewResponse = Omit<Review, 'deletedAt'> & {
  author: ReviewAuthor;
};

/** Resumo de avaliações de um jogo. `averageRating` na escala 0-10. */
export interface RatingSummary {
  averageRating: number | null;
  reviewCount: number;
}

type ReviewWithUser = Review & { user: User };

export function toReviewResponse(review: ReviewWithUser): ReviewResponse {
  return {
    id: review.id,
    userId: review.userId,
    gameId: review.gameId,
    rating: review.rating,
    content: review.content,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
    author: {
      id: review.user.id,
      username: review.user.username,
      displayName: review.user.displayName,
      avatarUrl: review.user.avatarUrl,
    },
  };
}
