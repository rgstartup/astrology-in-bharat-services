import { Inject, Injectable } from '@nestjs/common';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import { DRIZZLE } from '../../../../../core/drizzledb/drizzle.constants';
import type { DrizzleDb } from '../../../../../core/drizzledb/drizzle.types';
import {
  expertAccounts,
  expertProfessions,
  legacyProfessions,
  professions as taxonomyProfessions,
} from '../../../../../core/drizzledb/schema';
import { ExpertProfessionResponseDto } from '../dto/response/profession-response.dto';
import { IExpert } from '../../../../../shared/types/access-token.payload';

@Injectable()
export class GetExpertProfessionsUseCase {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async execute(expert: IExpert): Promise<ExpertProfessionResponseDto[]> {
    // Read from metadata first
    const [expertAccount] = await this.db
      .select({ metadata: expertAccounts.metadata })
      .from(expertAccounts)
      .where(eq(expertAccounts.id, expert.sub))
      .limit(1);

    const metadata = (expertAccount?.metadata as Record<string, unknown>) ?? {};
    const professionSlugs = (metadata.professions as string[]) ?? [];

    if (professionSlugs.length === 0) {
      // Fallback to legacy link table
      return this.getFromLegacy(expert);
    }

    // Join taxonomy for display details
    const rows = await this.db
      .select({
        slug: taxonomyProfessions.slug,
        title: taxonomyProfessions.title,
        icon: taxonomyProfessions.icon,
      })
      .from(taxonomyProfessions)
      .where(inArray(taxonomyProfessions.slug, professionSlugs));

    const primarySlug = metadata.primary_profession as string | undefined;

    return rows.map((row) => {
      const dto = new ExpertProfessionResponseDto();
      dto.id = 0;
      dto.profession_id = 0;
      dto.is_primary = row.slug === primarySlug;
      dto.title = row.title;
      dto.slug = row.slug;
      dto.icon = row.icon;
      return dto;
    });
  }

  private async getFromLegacy(expert: IExpert): Promise<ExpertProfessionResponseDto[]> {
    const rows = await this.db
      .select({
        id: expertProfessions.id,
        profession_id: expertProfessions.profession_id,
        is_primary: expertProfessions.is_primary,
        title: legacyProfessions.title,
        slug: legacyProfessions.slug,
        icon: legacyProfessions.icon,
      })
      .from(expertProfessions)
      .innerJoin(
        legacyProfessions,
        eq(legacyProfessions.id, expertProfessions.profession_id),
      )
      .where(eq(expertProfessions.expert_id, expert.sub))
      .orderBy(
        desc(expertProfessions.is_primary),
        asc(expertProfessions.created_at),
      );

    return rows.map((row) => {
      const dto = new ExpertProfessionResponseDto();
      dto.id = row.id;
      dto.profession_id = row.profession_id;
      dto.is_primary = row.is_primary;
      dto.title = row.title;
      dto.slug = row.slug;
      dto.icon = row.icon;
      return dto;
    });
  }
}