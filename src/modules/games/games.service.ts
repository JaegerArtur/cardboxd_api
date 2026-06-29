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

    return {
      data: games.map(toGameResponse),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  /** Detalhe de um jogo do catálogo (SPEC-0002 RF-2.5). Público. */
  async findById(id: string): Promise<GameResponse> {
    const game = await this.prisma.game.findFirst({
      where: { id, deletedAt: null },
      include: { tags: { include: { tag: true } } },
    });
    if (!game) throw new NotFoundException('jogo não encontrado');
    return toGameResponse(game);
  }
}
