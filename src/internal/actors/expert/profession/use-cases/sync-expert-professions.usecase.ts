import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { DRIZZLE } from '../../../../../core/drizzledb/drizzle.constants';
import type { DrizzleDb } from '../../../../../core/drizzledb/drizzle.types';
import {
  expertAccounts,
  expertProfessions,
  legacyProfessions,
  professions as taxonomyProfessions,
} from '../../../../../core/drizzledb/schema';
import { SyncExpertProfessionsDto } from '../dto/request/profession.dto';
import { ExpertProfessionResponseDto } from '../dto/response/profession-response.dto';
import { IExpert } from '../../../../../shared/types/access-token.payload';

@Injectable()
export class SyncExpertProfessionsUseCase {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async execute(
    expert: IExpert,
    dto: SyncExpertProfessionsDto,
  ): Promise<ExpertProfessionResponseDto[]> {
    const [expertAccount] = await this.db
      .select({ id: expertAccounts.id, metadata: expertAccounts.metadata })
      .from(expertAccounts)
      .where(eq(expertAccounts.id, expert.sub))
      .limit(1);

    if (!expertAccount) {
      throw new NotFoundException('Expert account not found');
    }

    if (!dto.slugs || dto.slugs.length === 0) {
      throw new BadRequestException('At least one profession must be selected');
    }

    const uniqueSlugs = Array.from(new Set(dto.slugs));

    // Validate against taxonomy catalog
    const validProfessions = await this.db
      .select({
        id: taxonomyProfessions.id,
        slug: taxonomyProfessions.slug,
        title: taxonomyProfessions.title,
        icon: taxonomyProfessions.icon,
        is_active: taxonomyProfessions.is_active,
      })
      .from(taxonomyProfessions)
      .where(
        and(
          inArray(taxonomyProfessions.slug, uniqueSlugs),
          eq(taxonomyProfessions.is_active, true),
        ),
      );

    if (validProfessions.length !== uniqueSlugs.length) {
      const validSlugs = validProfessions.map((p) => p.slug);
      const invalidSlugs = uniqueSlugs.filter((s) => !validSlugs.includes(s));
      throw new BadRequestException(
        `Invalid or inactive profession slugs: ${invalidSlugs.join(', ')}`,
      );
    }

    const primarySlug =
      dto.primary_slug && uniqueSlugs.includes(dto.primary_slug)
        ? dto.primary_slug
        : uniqueSlugs[0];

    // Write to metadata column
    const currentMetadata = (expertAccount.metadata as Record<string, unknown>) ?? {};
    await this.db
      .update(expertAccounts)
      .set({
        metadata: {
          ...currentMetadata,
          professions: uniqueSlugs,
          primary_profession: primarySlug,
        },
      })
      .where(eq(expertAccounts.id, expert.sub));

    // Also sync legacy link table for backward compat
    const professionIdMap = new Map(
      validProfessions.map((p) => [p.slug, p.id]),
    );

    // Look up legacy profession IDs by slug
    const legacyRows = await this.db
      .select({ id: legacyProfessions.id, slug: legacyProfessions.slug })
      .from(legacyProfessions)
      .where(inArray(legacyProfessions.slug, uniqueSlugs));

    const legacyIdMap = new Map(legacyRows.map((r) => [r.slug, r.id]));

    await this.db.transaction(async (tx) => {
      await tx
        .delete(expertProfessions)
        .where(eq(expertProfessions.expert_id, expert.sub));

      const insertValues = uniqueSlugs
        .map((slug) => {
          const id = legacyIdMap.get(slug);
          if (!id) return null;
          return {
            expert_id: expert.sub,
            profession_id: id,
            is_primary: slug === primarySlug,
          };
        })
        .filter((v): v is NonNullable<typeof v> => v !== null);

      if (insertValues.length > 0) {
        await tx.insert(expertProfessions).values(insertValues);
      }
    });

    // Return enriched list
    return validProfessions.map((p) => {
      const response = new ExpertProfessionResponseDto();
      response.id = professionIdMap.get(p.slug) ?? 0;
      response.profession_id = professionIdMap.get(p.slug) ?? 0;
      response.is_primary = p.slug === primarySlug;
      response.title = p.title;
      response.slug = p.slug;
      response.icon = p.icon;
      return response;
    });
  }
}