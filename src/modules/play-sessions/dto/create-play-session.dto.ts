import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class PlaySessionParticipantInput {
  @IsString()
  @MaxLength(60)
  displayName!: string;

  /** Opcional: id do usuário do CardBoxd, se o participante tiver conta. */
  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsInt()
  score?: number;

  @IsOptional()
  @IsBoolean()
  isWinner?: boolean;
}

export class CreatePlaySessionDto {
  @IsUUID()
  gameId!: string;

  @IsDateString()
  playedAt!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  durationMinutes?: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PlaySessionParticipantInput)
  participants!: PlaySessionParticipantInput[];
}
