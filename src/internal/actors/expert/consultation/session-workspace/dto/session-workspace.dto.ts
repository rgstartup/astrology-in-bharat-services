import {
  ArrayMaxSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class NoteEntryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  id!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  text!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  createdAt!: string;
}

/**
 * Request body for upserting astrologer consultation notes, timestamped entries, and/or lowercased tags.
 */
export class UpsertConsultationNotesDto {
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  note?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NoteEntryDto)
  @ArrayMaxSize(100)
  entries?: NoteEntryDto[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  @ArrayMaxSize(30)
  tags?: string[];
}

/**
 * Request body for creating a canonical lowercased tag in `taxonomy.tags`.
 */
export class CreateTagDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  name!: string;
}

/**
 * Request body for adding a quick question to `taxonomy.quick_questions`
 * and linking it to the authenticated expert.
 */
export class CreateQuickQuestionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  question!: string;
}
