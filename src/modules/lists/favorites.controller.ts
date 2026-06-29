import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { RequestUser } from '../../common/types/request-user.type';
import { ListsService } from './lists.service';

@ApiTags('favorites')
@ApiBearerAuth()
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly lists: ListsService) {}

  /** Jogos favoritados pelo usuário. */
  @Get()
  list(@CurrentUser() user: RequestUser) {
    return this.lists.listFavorites(user.id);
  }

  /** IDs dos jogos favoritados (para marcar o estado no frontend). */
  @Get('ids')
  ids(@CurrentUser() user: RequestUser) {
    return this.lists.favoriteGameIds(user.id);
  }

  @Put(':gameId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async add(
    @CurrentUser() user: RequestUser,
    @Param('gameId', ParseUUIDPipe) gameId: string,
  ) {
    await this.lists.addFavorite(user.id, gameId);
  }

  @Delete(':gameId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: RequestUser,
    @Param('gameId', ParseUUIDPipe) gameId: string,
  ) {
    await this.lists.removeFavorite(user.id, gameId);
  }
}
