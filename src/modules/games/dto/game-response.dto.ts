import type {
  Game,
  GameTag,
  Tag,
} from '../../../../generated/prisma/client';

export interface GameTagResponse {
  name: string;
  slug: string;
}

/** Jogo exposto na API — omite o controle interno de soft delete. */
export type GameResponse = Omit<Game, 'deletedAt'> & {
  tags: GameTagResponse[];
  /** Média das notas na escala 0-10 (null se não houver avaliações). */
  averageRating: number | null;
  reviewCount: number;
};

export interface GameRatingSummary {
  averageRating: number | null;
  reviewCount: number;
}

/** Página de resultados da listagem geral. */
export interface PaginatedGames {
  data: GameResponse[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

type GameWithTags = Game & {
  tags: (GameTag & { tag: Tag })[];
};

export function toGameResponse(
  game: GameWithTags,
  summary?: GameRatingSummary,
): GameResponse {
  return {
    id: game.id,
    title: game.title,
    type: game.type,
    description: game.description,
    coverUrl: game.coverUrl,
    releaseYear: game.releaseYear,
    minPlayers: game.minPlayers,
    maxPlayers: game.maxPlayers,
    playTimeMinutes: game.playTimeMinutes,
    publisher: game.publisher,
    designer: game.designer,
    createdAt: game.createdAt,
    updatedAt: game.updatedAt,
    tags: game.tags.map((gt) => ({ name: gt.tag.name, slug: gt.tag.slug })),
    averageRating: summary?.averageRating ?? null,
    reviewCount: summary?.reviewCount ?? 0,
  };
}
