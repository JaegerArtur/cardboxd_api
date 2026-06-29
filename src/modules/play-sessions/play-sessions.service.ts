import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditAction } from '../../../generated/prisma/enums';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import type { CreatePlaySessionDto } from './dto/create-play-session.dto';
import {
  type PlaySessionResponse,
  toPlaySessionResponse,
} from './dto/play-session-response.dto';

const sessionInclude = {
  game: true,
  participants: true,
};

@Injectable()
export class PlaySessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listMine(userId: string): Promise<PlaySessionResponse[]> {
    const sessions = await this.prisma.playSession.findMany({
      where: { userId, deletedAt: null },
      include: sessionInclude,
      orderBy: { playedAt: 'desc' },
    });
    return sessions.map(toPlaySessionResponse);
  }

  async create(
    userId: string,
    dto: CreatePlaySessionDto,
  ): Promise<PlaySessionResponse> {
    const game = await this.prisma.game.findFirst({
      where: { id: dto.gameId, deletedAt: null },
      select: { id: true },
    });
    if (!game) throw new NotFoundException('jogo não encontrado');

    const playedAt = new Date(dto.playedAt);
    if (playedAt.getTime() > Date.now()) {
      throw new BadRequestException('a data da partida não pode estar no futuro');
    }

    const session = await this.prisma.playSession.create({
      data: {
        userId,
        gameId: dto.gameId,
        playedAt,
        durationMinutes: dto.durationMinutes ?? null,
        notes: dto.notes ?? null,
        participants: {
          create: dto.participants.map((p) => ({
            displayName: p.displayName,
            userId: p.userId ?? null,
            score: p.score ?? null,
            isWinner: p.isWinner ?? false,
          })),
        },
      },
      include: sessionInclude,
    });

    await this.audit.log({
      action: AuditAction.CREATE,
      entity: 'PlaySession',
      entityId: session.id,
    });
    return toPlaySessionResponse(session);
  }

  async remove(userId: string, id: string): Promise<void> {
    const session = await this.prisma.playSession.findFirst({
      where: { id, deletedAt: null },
    });
    if (!session) throw new NotFoundException('partida não encontrada');
    if (session.userId !== userId) {
      throw new ForbiddenException('partida de outro usuário');
    }
    await this.prisma.playSession.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit.log({
      action: AuditAction.DELETE,
      entity: 'PlaySession',
      entityId: id,
    });
  }
}
