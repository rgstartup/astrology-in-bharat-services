import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { DRIZZLE } from '../../../../../core/drizzledb/drizzle.constants';
import type { DrizzleDb } from '../../../../../core/drizzledb/drizzle.types';
import {
  expertAccounts,
  expertSpecializations,
  legacySpecializations,
  specializations as taxonomySpecializations,
} from '../../../../../core/drizzledb/schema';
import { IExpert } from '@/shared/types/access-token.payload';
import { SyncExpertSpecializationsDto } from '../dto/request/sync-expert-specializations.dto';
import {
  ExpertAccountNotFoundError,
  InvalidSpecializationSelectionError,
} from '../errors';

@Injectable()
export class SyncExpertSpecializationsUseCase {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async execute(
    expert: IExpert,
    dto: SyncExpertSpecializationsDto,
  ): Promise<
    {
      id: number;
      specialization_id: number;
      title: string;
      slug: string;
      icon: string | null;
    }[]
  > {
    const [expertAccount] = await this.db
      .select({ id: expertAccounts.id, metadata: expertAccounts.metadata })
      .from(expertAccounts)
      .where(eq(expertAccounts.id, expert.sub))
      .limit(1);

    if (!expertAccount) {
      throw new ExpertAccountNotFoundError();
    }

    const uniqueSlugs = Array.from(new Set(dto.slugs));

    // Validate against taxonomy catalog
    const validSpecializations = await this.db
      .select({
        id: taxonomySpecializations.id,
        slug: taxonomySpecializations.slug,
        title: taxonomySpecializations.title,
        icon: taxonomySpecializations.icon,
        is_active: taxonomySpecializations.is_active,
      })
      .from(taxonomySpecializations)
      .where(
        and(
          inArray(taxonomySpecializations.slug, uniqueSlugs),
          eq(taxonomySpecializations.is_active, true),
        ),
      );

    if (validSpecializations.length !== uniqueSlugs.length) {
      throw new InvalidSpecializationSelectionError();
    }

    // Write to metadata column
    const currentMetadata = (expertAccount.metadata as Record<string, unknown>) ?? {};
    await this.db
      .update(expertAccounts)
      .set({
        metadata: {
          ...currentMetadata,
          specializations: uniqueSlugs,
        },
      })
      .where(eq(expertAccounts.id, expert.sub));

    // Also sync legacy link table for backward compat
    const legacyRows = await this.db
      .select({ id: legacySpecializations.id, slug: legacySpecializations.slug })
      .from(legacySpecializations)
      .where(inArray(legacySpecializations.slug, uniqueSlugs));

    const legacyIdMap = new Map(legacyRows.map((r) => [r.slug, r.id]));

    await this.db.transaction(async (tx) => {
      await tx
        .delete(expertSpecializations)
        .where(eq(expertSpecializations.expert_id, expert.sub));

      const insertValues = uniqueSlugs
        .map((slug) => {
          const id = legacyIdMap.get(slug);
          if (!id) return null;
          return {
            expert_id: expert.sub,
            specialization_id: id,
          };
        })
        .filter((v): v is NonNullable<typeof v> => v !== null);

      if (insertValues.length > 0) {
        await tx.insert(expertSpecializations).values(insertValues);
      }
    });

    // Return enriched list
    return validSpecializations.map((s) => ({
      id: legacyIdMap.get(s.slug) ?? 0,
      specialization_id: legacyIdMap.get(s.slug) ?? 0,
      title: s.title,
      slug: s.slug,
      icon: s.icon,
    }));
  }
}