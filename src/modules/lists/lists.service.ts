import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditAction } from '../../../generated/prisma/enums';
import type { GameList } from '../../../generated/prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import type { CreateListDto } from './dto/create-list.dto';
import type { UpdateListDto } from './dto/update-list.dto';
import type { AddListItemDto } from './dto/add-list-item.dto';
import {
  type ListDetail,
  type ListItemResponse,
  type ListSummary,
  toListItem,
  toListSummary,
} from './dto/list-response.dto';

const FAVORITES_TITLE = 'Favoritos';

const itemsInclude = {
  items: {
    where: { game: { deletedAt: null } },
    include: { game: true },
    orderBy: [{ position: 'asc' as const }, { createdAt: 'asc' as const }],
  },
  _count: { select: { items: true } },
};

@Injectable()
export class ListsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(userId: string, dto: CreateListDto): Promise<ListSummary> {
    const list = await this.prisma.gameList.create({
      data: {
        userId,
        title: dto.title,
        description: dto.description ?? null,
        isRanked: dto.isRanked ?? false,
        isPublic: dto.isPublic ?? true,
      },
      include: { _count: { select: { items: true } } },
    });
    await this.audit.log({
      action: AuditAction.CREATE,
      entity: 'GameList',
      entityId: list.id,
      after: { title: list.title },
    });
    return toListSummary(list);
  }

  async findMine(userId: string): Promise<ListSummary[]> {
    const lists = await this.prisma.gameList.findMany({
      where: { userId, deletedAt: null },
      include: { _count: { select: { items: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return lists.map(toListSummary);
  }

  async findById(id: string, viewerId?: string): Promise<ListDetail> {
    const list = await this.prisma.gameList.findFirst({
      where: { id, deletedAt: null },
      include: itemsInclude,
    });
    if (!list) throw new NotFoundException('lista não encontrada');
    if (!list.isPublic && list.userId !== viewerId) {
      throw new ForbiddenException('lista privada');
    }
    return {
      ...toListSummary(list),
      items: list.items.map(toListItem),
    };
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateListDto,
  ): Promise<ListSummary> {
    await this.assertOwner(userId, id);
    const list = await this.prisma.gameList.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.isRanked !== undefined ? { isRanked: dto.isRanked } : {}),
        ...(dto.isPublic !== undefined ? { isPublic: dto.isPublic } : {}),
      },
      include: { _count: { select: { items: true } } },
    });
    await this.audit.log({
      action: AuditAction.UPDATE,
      entity: 'GameList',
      entityId: id,
    });
    return toListSummary(list);
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.assertOwner(userId, id);
    await this.prisma.gameList.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit.log({
      action: AuditAction.DELETE,
      entity: 'GameList',
      entityId: id,
    });
  }

  async addItem(
    userId: string,
    listId: string,
    dto: AddListItemDto,
  ): Promise<ListItemResponse> {
    await this.assertOwner(userId, listId);
    await this.assertGameExists(dto.gameId);

    const item = await this.prisma.gameListItem.upsert({
      where: { listId_gameId: { listId, gameId: dto.gameId } },
      update: {
        note: dto.note ?? null,
        ...(dto.position !== undefined ? { position: dto.position } : {}),
      },
      create: {
        listId,
        gameId: dto.gameId,
        note: dto.note ?? null,
        position: dto.position ?? null,
      },
      include: { game: true },
    });
    return toListItem(item);
  }

  async removeItem(
    userId: string,
    listId: string,
    gameId: string,
  ): Promise<void> {
    await this.assertOwner(userId, listId);
    await this.prisma.gameListItem.deleteMany({ where: { listId, gameId } });
  }

  // ---- Favoritos (lista reservada por usuário) -----------------------------

  async listFavorites(userId: string): Promise<ListItemResponse[]> {
    const fav = await this.prisma.gameList.findFirst({
      where: { userId, title: FAVORITES_TITLE, deletedAt: null },
      include: itemsInclude,
    });
    return fav ? fav.items.map(toListItem) : [];
  }

  async favoriteGameIds(userId: string): Promise<string[]> {
    const fav = await this.prisma.gameList.findFirst({
      where: { userId, title: FAVORITES_TITLE, deletedAt: null },
      include: { items: { select: { gameId: true } } },
    });
    return fav ? fav.items.map((i) => i.gameId) : [];
  }

  async addFavorite(userId: string, gameId: string): Promise<void> {
    await this.assertGameExists(gameId);
    const fav = await this.ensureFavoritesList(userId);
    await this.prisma.gameListItem.upsert({
      where: { listId_gameId: { listId: fav.id, gameId } },
      update: {},
      create: { listId: fav.id, gameId },
    });
  }

  async removeFavorite(userId: string, gameId: string): Promise<void> {
    const fav = await this.prisma.gameList.findFirst({
      where: { userId, title: FAVORITES_TITLE, deletedAt: null },
      select: { id: true },
    });
    if (fav) {
      await this.prisma.gameListItem.deleteMany({
        where: { listId: fav.id, gameId },
      });
    }
  }

  private async ensureFavoritesList(userId: string): Promise<GameList> {
    const existing = await this.prisma.gameList.findFirst({
      where: { userId, title: FAVORITES_TITLE, deletedAt: null },
    });
    if (existing) return existing;
    return this.prisma.gameList.create({
      data: {
        userId,
        title: FAVORITES_TITLE,
        description: 'Meus jogos favoritos',
        isPublic: false,
      },
    });
  }

  private async assertOwner(userId: string, listId: string): Promise<GameList> {
    const list = await this.prisma.gameList.findFirst({
      where: { id: listId, deletedAt: null },
    });
    if (!list) throw new NotFoundException('lista não encontrada');
    if (list.userId !== userId) {
      throw new ForbiddenException('lista de outro usuário');
    }
    return list;
  }

  private async assertGameExists(gameId: string): Promise<void> {
    const game = await this.prisma.game.findFirst({
      where: { id: gameId, deletedAt: null },
      select: { id: true },
    });
    if (!game) throw new NotFoundException('jogo não encontrado');
  }
}
