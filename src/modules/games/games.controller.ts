import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { ListGamesDto } from './dto/list-games.dto';
import { GamesService } from './games.service';

@ApiTags('games')
@Controller('games')
export class GamesController {
  constructor(private readonly games: GamesService) {}

  /**
   * Listagem geral do catálogo. Pública (SPEC-0002 RF-2.1).
   * - Tela inicial: `GET /v1/games?limit=8`
   * - Tela de explorar: `GET /v1/games?search=catan&type=BOARDGAME&page=2`
   */
  @Public()
  @Get()
  @ApiOperation({ summary: 'Lista jogos do catálogo (busca, filtro, paginação)' })
  list(@Query() query: ListGamesDto) {
    return this.games.list(query);
  }

  /** Detalhe de um jogo específico. Público. */
  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Detalhe de um jogo do catálogo' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.games.findById(id);
  }
}
