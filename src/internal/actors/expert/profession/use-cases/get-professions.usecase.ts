import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  or,
  type SQL,
} from 'drizzle-orm';
import { DRIZZLE } from '../../../../../core/drizzledb/drizzle.constants';
import type { DrizzleDb } from '../../../../../core/drizzledb/drizzle.types';
import { professions } from '../../../../../core/drizzledb/schema';
import { GetProfessionsDto } from '../dto/request/profession.dto';
import { PaginatedResponseDto } from '../../../../../shared/dto/paginated-response.dto';
import { ProfessionResponseDto } from '../dto/response/profession-response.dto';

const sortColumns = {
  sort_order: professions.sort_order,
  title: professions.title,
  slug: professions.slug,
  created_at: professions.created_at,
} as const;

@Injectable()
export class GetProfessionsUseCase {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async execute(dto: GetProfessionsDto) {
    const where = this.listWhere(dto);

    const sortCol =
      sortColumns[dto.sort_by ?? 'sort_order'] ?? professions.sort_order;
    const direction =
      (dto.order ?? 'ASC').toUpperCase() === 'DESC' ? desc : asc;
    const orderBy =
      sortCol === professions.sort_order
        ? [direction(sortCol)]
        : [direction(sortCol), asc(professions.sort_order)];

    const items = await this.db
      .select()
      .from(professions)
      .where(where)
      .orderBy(...orderBy)
      .limit(dto.limit)
      .offset(dto.offset);

    const [{ value: total }] = await this.db
      .select({ value: count() })
      .from(professions)
      .where(where);

    const dtos = items.map((item) => this.toDto(item));
    return PaginatedResponseDto.from(dtos, total, dto);
  }

  async getById(id: number): Promise<ProfessionResponseDto> {
    const rows = await this.db
      .select()
      .from(professions)
      .where(eq(professions.id, id))
      .limit(1);
    const profession = rows[0];
    if (!profession) throw new NotFoundException('Profession not found');
    return this.toDto(profession);
  }

  private toDto(row: typeof professions.$inferSelect): ProfessionResponseDto {
    const dto = new ProfessionResponseDto();
    dto.id = row.id;
    dto.title = row.title;
    dto.slug = row.slug;
    dto.description = row.description;
    dto.icon = row.icon;
    dto.is_active = row.is_active;
    dto.sort_order = row.sort_order;
    dto.created_at = row.created_at;
    dto.updated_at = row.updated_at;
    return dto;
  }

  private listWhere(dto: GetProfessionsDto): SQL {
    const conditions: SQL[] = [];

    if (dto.is_active !== undefined) {
      conditions.push(eq(professions.is_active, dto.is_active));
    } else {
      conditions.push(eq(professions.is_active, true));
    }

    if (dto.search && dto.search.trim()) {
      const searchPattern = `%${dto.search.trim()}%`;
      conditions.push(
        or(
          ilike(professions.title, searchPattern),
          ilike(professions.description, searchPattern),
          ilike(professions.slug, searchPattern),
        )!,
      );
    }

    return and(...conditions)!;
  }
}