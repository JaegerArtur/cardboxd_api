import { Module } from '@nestjs/common';
import { FavoritesController } from './favorites.controller';
import { ListsController } from './lists.controller';
import { ListsService } from './lists.service';

@Module({
  controllers: [ListsController, FavoritesController],
  providers: [ListsService],
  exports: [ListsService],
})
export class ListsModule {}
