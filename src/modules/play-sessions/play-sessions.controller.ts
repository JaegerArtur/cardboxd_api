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
import type { RequestUser } from '../../common/types/request-user.type';
import { CreatePlaySessionDto } from './dto/create-play-session.dto';
import { PlaySessionsService } from './play-sessions.service';

@ApiTags('play-sessions')
@ApiBearerAuth()
@Controller('play-sessions')
export class PlaySessionsController {
  constructor(private readonly sessions: PlaySessionsService) {}

  /** Minhas partidas, da mais recente para a mais antiga. */
  @Get('me')
  listMine(@CurrentUser() user: RequestUser) {
    return this.sessions.listMine(user.id);
  }

  @Post()
  create(@CurrentUser() user: RequestUser, @Body() dto: CreatePlaySessionDto) {
    return this.sessions.create(user.id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.sessions.remove(user.id, id);
  }
}
