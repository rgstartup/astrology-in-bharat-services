import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '@/core/drizzledb/drizzle.constants';
import type { DrizzleDb } from '@/core/drizzledb/drizzle.types';
import { specializations as taxonomySpecializations } from '@/core/drizzledb/schema';
import { AddExpertSpecializationDto } from '../dto/request/add-specialization.dto';

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

@Injectable()
export class CreateSpecializationUseCase {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async execute(dto: AddExpertSpecializationDto) {
    const title = dto.title.trim();
    const slug = toSlug(title);

    if (!slug) {
      throw new BadRequestException(
        'Specialization title must contain letters or numbers',
      );
    }

    const [existing] = await this.db
      .select()
      .from(taxonomySpecializations)
      .where(eq(taxonomySpecializations.slug, slug))
      .limit(1);

    if (existing) {
      return existing;
    }

    const [created] = await this.db
      .insert(taxonomySpecializations)
      .values({
        title,
        slug,
        is_active: true,
        sort_order: 0,
      })
      .returning();

    return created;
  }
}
