import type {
  Game,
  GameList,
  GameListItem,
} from '../../../../generated/prisma/client';

export interface ListSummary {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  isRanked: boolean;
  isPublic: boolean;
  itemCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListItemGame {
  id: string;
  title: string;
  type: Game['type'];
  coverUrl: string | null;
  releaseYear: number | null;
}

export interface ListItemResponse {
  gameId: string;
  position: number | null;
  note: string | null;
  addedAt: Date;
  game: ListItemGame;
}

export interface ListDetail extends ListSummary {
  items: ListItemResponse[];
}

type ListWithCount = GameList & { _count: { items: number } };
type ItemWithGame = GameListItem & { game: Game };

export function toListSummary(list: ListWithCount): ListSummary {
  return {
    id: list.id,
    userId: list.userId,
    title: list.title,
    description: list.description,
    isRanked: list.isRanked,
    isPublic: list.isPublic,
    itemCount: list._count.items,
    createdAt: list.createdAt,
    updatedAt: list.updatedAt,
  };
}

export function toListItem(item: ItemWithGame): ListItemResponse {
  return {
    gameId: item.gameId,
    position: item.position,
    note: item.note,
    addedAt: item.createdAt,
    game: {
      id: item.game.id,
      title: item.game.title,
      type: item.game.type,
      coverUrl: item.game.coverUrl,
      releaseYear: item.game.releaseYear,
    },
  };
}
