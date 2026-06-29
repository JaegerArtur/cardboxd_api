import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import type { RequestUser } from '../../common/types/request-user.type';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: RequestUser) {
    return this.users.findById(user.id);
  }

  @ApiBearerAuth()
  @Patch('me')
  updateMe(@CurrentUser() user: RequestUser, @Body() dto: UpdateUserDto) {
    return this.users.update(user.id, dto);
  }

  @ApiBearerAuth()
  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteMe(@CurrentUser() user: RequestUser) {
    await this.users.softDelete(user.id);
  }

  /** Perfil público de um usuário (por username). */
  @Public()
  @Get(':username')
  publicProfile(@Param('username') username: string) {
    return this.users.getPublicProfile(username);
  }

  /** Se o usuário logado segue o usuário alvo. */
  @ApiBearerAuth()
  @Get(':id/follow')
  async followStatus(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return { isFollowing: await this.users.isFollowing(user.id, id) };
  }

  @ApiBearerAuth()
  @Put(':id/follow')
  @HttpCode(HttpStatus.NO_CONTENT)
  async follow(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.users.follow(user.id, id);
  }

  @ApiBearerAuth()
  @Delete(':id/follow')
  @HttpCode(HttpStatus.NO_CONTENT)
  async unfollow(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.users.unfollow(user.id, id);
  }
}
