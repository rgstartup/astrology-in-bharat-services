import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import TrimString from '@/shared/decorators/transform/trim.transform';

export class AddExpertSpecializationDto {
  @IsNotEmpty()
  @IsString()
  @TrimString()
  @MinLength(2)
  @MaxLength(80)
  title!: string;
}
