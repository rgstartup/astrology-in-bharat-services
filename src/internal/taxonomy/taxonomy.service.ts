import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, ilike, type SQL } from 'drizzle-orm';
import { DRIZZLE } from '@/core/drizzledb/drizzle.constants';
import type { DrizzleDb } from '@/core/drizzledb/drizzle.types';
import {
  professions,
  specializations,
  consultationTopics,
  tags,
} from '@/core/drizzledb/schema/taxonomy';

@Injectable()
export class TaxonomyService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async getProfessions(params: {
    is_active?: boolean;
    search?: string;
    limit?: number;
    offset?: number;
  }) {
    const conditions: SQL[] = [];
    if (params.is_active !== undefined) {
      conditions.push(eq(professions.is_active, params.is_active));
    } else {
      conditions.push(eq(professions.is_active, true));
    }
    if (params.search?.trim()) {
      const pattern = `%${params.search.trim()}%`;
      conditions.push(
        ilike(professions.title, pattern),
      );
    }
    const limit = params.limit ?? 50;
    const offset = params.offset ?? 0;
    return this.db
      .select()
      .from(professions)
      .where(and(...conditions))
      .orderBy(asc(professions.sort_order), asc(professions.title))
      .limit(limit)
      .offset(offset);
  }

  async getSpecializations(params: {
    is_active?: boolean;
    search?: string;
    limit?: number;
    offset?: number;
  }) {
    const conditions: SQL[] = [];
    if (params.is_active !== undefined) {
      conditions.push(eq(specializations.is_active, params.is_active));
    } else {
      conditions.push(eq(specializations.is_active, true));
    }
    if (params.search?.trim()) {
      const pattern = `%${params.search.trim()}%`;
      conditions.push(ilike(specializations.title, pattern));
    }
    const limit = params.limit ?? 50;
    const offset = params.offset ?? 0;
    return this.db
      .select()
      .from(specializations)
      .where(and(...conditions))
      .orderBy(asc(specializations.sort_order), asc(specializations.title))
      .limit(limit)
      .offset(offset);
  }

  async getConsultationTopics(params: {
    is_active?: boolean;
    search?: string;
    limit?: number;
    offset?: number;
  }) {
    const conditions: SQL[] = [];
    if (params.is_active !== undefined) {
      conditions.push(eq(consultationTopics.is_active, params.is_active));
    } else {
      conditions.push(eq(consultationTopics.is_active, true));
    }
    if (params.search?.trim()) {
      const pattern = `%${params.search.trim()}%`;
      conditions.push(ilike(consultationTopics.title, pattern));
    }
    const limit = params.limit ?? 50;
    const offset = params.offset ?? 0;
    return this.db
      .select()
      .from(consultationTopics)
      .where(and(...conditions))
      .orderBy(asc(consultationTopics.sort_order), asc(consultationTopics.title))
      .limit(limit)
      .offset(offset);
  }

  async getTags(params: { search?: string; limit?: number; offset?: number }) {
    const limit = params.limit ?? 50;
    const offset = params.offset ?? 0;
    if (params.search?.trim()) {
      const pattern = `%${params.search.trim()}%`;
      return this.db
        .select()
        .from(tags)
        .where(ilike(tags.name, pattern))
        .orderBy(asc(tags.name))
        .limit(limit)
        .offset(offset);
    }
    return this.db
      .select()
      .from(tags)
      .orderBy(asc(tags.name))
      .limit(limit)
      .offset(offset);
  }
}