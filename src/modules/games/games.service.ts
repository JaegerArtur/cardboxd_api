import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { ListGamesDto } from './dto/list-games.dto';
import {
  type GameResponse,
  type PaginatedGames,
  toGameResponse,
} from './dto/game-response.dto';

@Injectable()
export class GamesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Listagem geral do catálogo (SPEC-0002). Suporta busca por título, filtro
   * por tipo e paginação. É a mesma chamada usada pela tela inicial (com um
   * limite pequeno) e pela tela de explorar (com busca/filtro/paginação).
   */
  async list(query: ListGamesDto): Promise<PaginatedGames> {
    const page = query.page;
    const limit = query.limit;

    const where: Prisma.GameWhereInput = {
      deletedAt: null,
      ...(query.type ? { type: query.type } : {}),
      ...(query.search
        ? { title: { contains: query.search, mode: 'insensitive' } }
        : {}),
    };

    const [games, total] = await Promise.all([
      this.prisma.game.findMany({
        where,
        include: { tags: { include: { tag: true } } },
        orderBy: { title: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.game.count({ where }),
    ]);

    const summaries = await this.ratingSummaries(games.map((g) => g.id));

    return {
      data: games.map((g) => toGameResponse(g, summaries.get(g.id))),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  /** Média (0-10) e contagem de reviews por jogo, em uma só query. */
  private async ratingSummaries(
    gameIds: string[],
  ): Promise<Map<string, { averageRating: number | null; reviewCount: number }>> {
    const map = new Map<
      string,
      { averageRating: number | null; reviewCount: number }
    >();
    if (gameIds.length === 0) return map;

    const grouped = await this.prisma.review.groupBy({
      by: ['gameId'],
      where: { gameId: { in: gameIds }, deletedAt: null },
      _avg: { rating: true },
      _count: true,
    });
    for (const row of grouped) {
      map.set(row.gameId, {
        averageRating:
          row._avg.rating != null ? Math.round(row._avg.rating * 10) / 10 : null,
        reviewCount: row._count,
      });
    }
    return map;
  }

  /** Detalhe de um jogo do catálogo (SPEC-0002 RF-2.5). Público. */
  async findById(id: string): Promise<GameResponse> {
    const game = await this.prisma.game.findFirst({
      where: { id, deletedAt: null },
      include: { tags: { include: { tag: true } } },
    });
    if (!game) throw new NotFoundException('jogo não encontrado');
    const summaries = await this.ratingSummaries([game.id]);
    return toGameResponse(game, summaries.get(game.id));
  }
}
