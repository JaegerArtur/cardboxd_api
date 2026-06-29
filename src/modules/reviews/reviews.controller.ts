import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import type { RequestUser } from '../../common/types/request-user.type';
import { UpsertReviewDto } from './dto/upsert-review.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('reviews')
@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  /** Lista as reviews de um jogo. Pública. */
  @Public()
  @Get('games/:gameId/reviews')
  list(@Param('gameId', ParseUUIDPipe) gameId: string) {
    return this.reviews.listByGame(gameId);
  }

  /** Cria ou atualiza a própria avaliação de um jogo. */
  @ApiBearerAuth()
  @Post('games/:gameId/reviews')
  upsert(
    @CurrentUser() user: RequestUser,
    @Param('gameId', ParseUUIDPipe) gameId: string,
    @Body() dto: UpsertReviewDto,
  ) {
    return this.reviews.upsertForGame(user.id, gameId, dto);
  }

  /** Remove a própria avaliação. */
  @ApiBearerAuth()
  @Delete('reviews/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.reviews.remove(user.id, id);
  }
}
