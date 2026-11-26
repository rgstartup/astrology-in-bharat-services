import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { DRIZZLE } from '../../../../../core/drizzledb/drizzle.constants';
import type { DrizzleDb } from '../../../../../core/drizzledb/drizzle.types';
import { expertAccounts, specializations } from '../../../../../core/drizzledb/schema';
import { GetSpecializationsDto } from '../dto/request/get-specializations.dto';
import { PaginatedResponseDto } from '../../../../../shared/dto/paginated-response.dto';

const sortColumns = {
  sort_order: specializations.sort_order,
  title: specializations.title,
  slug: specializations.slug,
  created_at: specializations.created_at,
} as const;

@Injectable()
export class GetSpecializationsUseCase {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async execute(dto: GetSpecializationsDto) {
    const where = this.listWhere(dto);

    const sortCol =
      sortColumns[dto.sort_by ?? 'sort_order'] ?? specializations.sort_order;
    const direction =
      (dto.order ?? 'ASC').toUpperCase() === 'DESC' ? desc : asc;
    const orderBy =
      sortCol === specializations.sort_order
        ? [direction(sortCol)]
        : [direction(sortCol), asc(specializations.sort_order)];

    const items = await this.db
      .select()
      .from(specializations)
      .where(where)
      .orderBy(...orderBy)
      .limit(dto.limit)
      .offset(dto.offset);

    const [{ value: total }] = await this.db
      .select({ value: count() })
      .from(specializations)
      .where(where);

    return PaginatedResponseDto.from(items, total, dto);
  }

  async getAvailableForExpert(expertId: number) {
    // Read from expert account metadata
    const [expertAccount] = await this.db
      .select({ metadata: expertAccounts.metadata })
      .from(expertAccounts)
      .where(eq(expertAccounts.id, expertId))
      .limit(1);

    const metadata = (expertAccount?.metadata as Record<string, unknown>) ?? {};
    const specSlugs = (metadata.specializations as string[]) ?? [];

    if (specSlugs.length === 0) {
      // Fallback: return all active specializations
      return this.db
        .select()
        .from(specializations)
        .where(eq(specializations.is_active, true))
        .orderBy(asc(specializations.sort_order));
    }

    return this.db
      .select()
      .from(specializations)
      .where(
        and(
          eq(specializations.is_active, true),
          inArray(specializations.slug, specSlugs),
        ),
      )
      .orderBy(asc(specializations.sort_order));
  }

  private listWhere(dto: GetSpecializationsDto): SQL {
    const conditions: SQL[] = [];

    if (dto.is_active !== undefined) {
      conditions.push(eq(specializations.is_active, dto.is_active));
    } else {
      conditions.push(eq(specializations.is_active, true));
    }

    if (dto.profession_slug) {
      // Filter by profession slug - since taxonomy doesn't store this relation,
      // we return all active specializations for now
      // TODO: implement profession-specialization filtering via metadata or separate mapping
    }

    if (dto.search && dto.search.trim()) {
      const searchPattern = `%${dto.search.trim()}%`;
      conditions.push(
        or(
          ilike(specializations.title, searchPattern),
          ilike(specializations.description, searchPattern),
          ilike(specializations.slug, searchPattern),
        )!,
      );
    }

    return and(...conditions)!;
  }
}