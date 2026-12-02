import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class GetChoghadiyaDto {
  @IsNotEmpty()
  @IsString()
  datetime!: string;

  @IsNotEmpty()
  @IsString()
  lat!: string;

  @IsNotEmpty()
  @IsString()
  lon!: string;

  @IsOptional()
  @IsString()
  lang?: string;
}
