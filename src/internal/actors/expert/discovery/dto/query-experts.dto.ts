import { PaginationDto } from "@/shared/dto/pagination.dto";
import { Transform, Type } from "class-transformer";
import {
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from "class-validator";

function toStringArray(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value
      .flatMap((v) => String(v).split(","))
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return value;
}

export class QueryExpertsDto extends PaginationDto {
  // Search by expert name
  @IsOptional()
  @IsString()
  q?: string;

  // Filter by specialization (comma-separated or array)
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  specializations?: string[];

  // Filter by specialization slugs against expert.account.metadata.specializations
  @IsOptional()
  @Transform(({ value }) => toStringArray(value))
  @IsArray()
  @IsString({ each: true })
  specializationSlugs?: string[];

  // Filter by location (city)
  @IsOptional()
  @IsString()
  location?: string;

  // Filter by state
  @IsOptional()
  @IsString()
  state?: string;

  // Filter by minimum rating
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  minRating?: number;

  // Filter by experience level
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minExperience?: number;

  // Filter by languages (comma-separated)
  @IsOptional()
  @IsString()
  languages?: string;

  // Filter by price range
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  // Sorting: 'experience' | 'rating' | 'newest' | 'name' | 'price_asc' | 'price_desc' | 'none'
  @IsOptional()
  @IsIn([
    "experience",
    "rating",
    "newest",
    "name",
    "price_asc",
    "price_desc",
    "none",
  ])
  sort?: string = "newest";

  // Filter by online/available status
  @IsOptional()
  @IsString()
  onlineOnly?: string;

  // New filters
  @IsOptional()
  @IsString()
  service?: string;

  @IsOptional()
  @IsString()
  online?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  rating?: number;
}
