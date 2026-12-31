import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../../../../core/drizzledb/drizzle.constants';
import type { DrizzleDb } from '../../../../../core/drizzledb/drizzle.types';
import { professions as taxonomyProfessions } from '../../../../../core/drizzledb/schema';
import { AddExpertProfessionDto } from '../dto/request/profession.dto';

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

@Injectable()
export class CreateProfessionUseCase {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async execute(dto: AddExpertProfessionDto) {
    const title = dto.title.trim();
    const slug = toSlug(title);

    if (!slug) {
      throw new BadRequestException('Profession title must contain letters or numbers');
    }

    const [existing] = await this.db
      .select()
      .from(taxonomyProfessions)
      .where(eq(taxonomyProfessions.slug, slug))
      .limit(1);

    if (existing) {
      return existing;
    }

    const [created] = await this.db
      .insert(taxonomyProfessions)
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
