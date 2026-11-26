import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { asc, eq, ilike } from 'drizzle-orm';
import { DRIZZLE } from '@/core/drizzledb/drizzle.constants';
import type { DrizzleDb } from '@/core/drizzledb/drizzle.types';
import { tags as taxonomyTags } from '@/core/drizzledb/schema';

export interface TagItem {
  id: number;
  name: string;
}

/**
 * Manages canonical lowercased unique tags in `taxonomy.tags`.
 */
@Injectable()
export class ManageTagsUseCase {
  constructor(
    @Inject(DRIZZLE)
    private readonly db: DrizzleDb,
  ) {}

  /**
   * Lists canonical tags, optionally filtered by substring query.
   *
   * @param query - Optional case-insensitive search term.
   * @returns Alphabetically sorted list of tags.
   */
  async list(query?: string): Promise<TagItem[]> {
    const trimmed = query?.trim().toLowerCase();
    const rows = trimmed
      ? await this.db
          .select({ id: taxonomyTags.id, name: taxonomyTags.name })
          .from(taxonomyTags)
          .where(ilike(taxonomyTags.name, `%${trimmed}%`))
          .orderBy(asc(taxonomyTags.name))
      : await this.db
          .select({ id: taxonomyTags.id, name: taxonomyTags.name })
          .from(taxonomyTags)
          .orderBy(asc(taxonomyTags.name));

    return rows;
  }

  /**
   * Creates or returns an existing lowercased tag in `taxonomy.tags`.
   *
   * @param rawName - Tag string (normalized to lowercase).
   * @returns Canonical tag item.
   * @throws BadRequestException When the normalized tag is empty.
   */
  async create(rawName: string): Promise<TagItem> {
    const name = rawName.trim().toLowerCase();
    if (!name) {
      throw new BadRequestException('Tag name cannot be empty');
    }

    await this.db
      .insert(taxonomyTags)
      .values({ name })
      .onConflictDoNothing();

    const [row] = await this.db
      .select({ id: taxonomyTags.id, name: taxonomyTags.name })
      .from(taxonomyTags)
      .where(eq(taxonomyTags.name, name))
      .limit(1);

    return row!;
  }
}
