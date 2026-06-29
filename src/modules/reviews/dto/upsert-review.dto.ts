import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class UpsertReviewDto {
  /** Nota de 0 a 10 (0 a 5 estrelas em incrementos de meia estrela). */
  @IsInt()
  @Min(0)
  @Max(10)
  rating!: number;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  content?: string;
}
