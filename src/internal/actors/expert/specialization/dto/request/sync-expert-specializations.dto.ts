import { ArrayMinSize, IsArray, IsString } from 'class-validator';

export class SyncExpertSpecializationsDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  slugs!: string[];
}