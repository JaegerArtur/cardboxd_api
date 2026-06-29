import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { GameType } from '../../../../generated/prisma/enums';

/**
 * Parâmetros de query da listagem geral de jogos (SPEC-0002).
 * Usada tanto pela tela inicial (limite pequeno) quanto pela tela de explorar
 * (busca + filtro + paginação).
 */
export class ListGamesDto {
  /** Página (1-based). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  /** Itens por página. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  /** Busca parcial por título (case-insensitive). */
  @IsOptional()
  @IsString()
  search?: string;

  /** Filtro por tipo de jogo. */
  @IsOptional()
  @IsEnum(GameType)
  type?: GameType;
}
