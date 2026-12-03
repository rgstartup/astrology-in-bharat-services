import { IsEnum, IsOptional, IsString } from 'class-validator';
import TrimString from '@/shared/decorators/transform/trim.transform';
import { PaginationDto } from '@/shared/dto/pagination.dto';
import {
  ConsultationMode,
  ConsultationStatus,
} from '@/internal/consultation/enums';

/**
 * Query parameters for `GET /v1/client/consultations/history`.
 */
export class GetConsultationHistoryDto extends PaginationDto {
  @IsOptional()
  @IsString()
  @TrimString()
  declare search?: string;

  @IsOptional()
  @IsEnum(ConsultationMode)
  mode?: ConsultationMode;

  @IsOptional()
  @IsEnum(ConsultationStatus)
  declare status?: ConsultationStatus;
}
