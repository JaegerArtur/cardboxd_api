import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditAction } from '../../../generated/prisma/enums';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import type { UpsertReviewDto } from './dto/upsert-review.dto';
import {
  type RatingSummary,
  type ReviewResponse,
  toReviewResponse,
} from './dto/review-response.dto';

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Cria ou atualiza a avaliação do usuário para um jogo. Cada usuário tem no
   * máximo uma review por jogo (SPEC-0003 RF-3.4).
   */
  async upsertForGame(
    userId: string,
    gameId: string,
    dto: UpsertReviewDto,
  ): Promise<ReviewResponse> {
    const game = await this.prisma.game.findFirst({
      where: { id: gameId, deletedAt: null },
      select: { id: true },
    });
    if (!game) throw new NotFoundException('jogo não encontrado');

    const existing = await this.prisma.review.findFirst({
      where: { userId, gameId, deletedAt: null },
    });

    const review = existing
      ? await this.prisma.review.update({
          where: { id: existing.id },
          data: { rating: dto.rating, content: dto.content ?? null },
          include: { user: true },
        })
      : await this.prisma.review.create({
          data: {
            userId,
            gameId,
            rating: dto.rating,
            content: dto.content ?? null,
          },
          include: { user: true },
        });

    await this.audit.log({
      action: existing ? AuditAction.UPDATE : AuditAction.CREATE,
      entity: 'Review',
      entityId: review.id,
      after: { rating: review.rating, content: review.content },
    });

    return toReviewResponse(review);
  }

  /** Lista as reviews de um jogo, da mais recente para a mais antiga. */
  async listByGame(gameId: string): Promise<ReviewResponse[]> {
    const reviews = await this.prisma.review.findMany({
      where: { gameId, deletedAt: null },
      include: { user: true },
      orderBy: { createdAt: 'desc' },
    });
    return reviews.map(toReviewResponse);
  }

  /** Resumo (média na escala 0-10 + contagem) de um jogo. */
  async summaryForGame(gameId: string): Promise<RatingSummary> {
    const agg = await this.prisma.review.aggregate({
      where: { gameId, deletedAt: null },
      _avg: { rating: true },
      _count: true,
    });
    return {
      averageRating:
        agg._avg.rating != null ? Math.round(agg._avg.rating * 10) / 10 : null,
      reviewCount: agg._count,
    };
  }

  /** Remove (soft delete) a própria avaliação. */
  async remove(userId: string, reviewId: string): Promise<void> {
    const review = await this.prisma.review.findFirst({
      where: { id: reviewId, deletedAt: null },
    });
    if (!review) throw new NotFoundException('review não encontrada');
    if (review.userId !== userId) {
      throw new ForbiddenException('não é possível remover review de outro usuário');
    }

    await this.prisma.review.update({
      where: { id: reviewId },
      data: { deletedAt: new Date() },
    });
    await this.audit.log({
      action: AuditAction.DELETE,
      entity: 'Review',
      entityId: reviewId,
    });
  }
}
