import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import {
  and,
  count,
  desc,
  eq,
  exists,
  gte,
  ilike,
  inArray,
  sql,
  type SQL,
} from "drizzle-orm";
import { DRIZZLE } from "@/core/drizzledb/drizzle.constants";
import type { DrizzleDb } from "@/core/drizzledb/drizzle.types";
import {
  expertAccounts,
  expertConsultationPricing,
  expertProfessions,
  expertSpecializations,
  professions,
  specializations,
} from "@/core/drizzledb/schema";
import { QueryExpertsDto } from "../dto/query-experts.dto";
import { PaginatedResponseDto } from "@/shared/dto/paginated-response.dto";
import {
  ExpertClientStatus,
  PricingStatus,
  PricingTargetAudience,
} from "@/core/enums";
import { toExpertPricingResponse } from "../../account/account.mapper";
import { PresenceService } from "@/internal/actors/expert/presence/presence.service";
import { ExpertDiscoveryResponseDto } from "../dto/expert-discovery-response.dto";
import consultationConfig from "@/config/consultation.config";
import { ApiResponse } from "@/shared/http/responses";

type PricingSubqueryResult = {
  id: number;
  call_price: string | null;
  video_call_price: string | null;
  chat_price: string | null;
  currency: string;
  effective_from: string;
};

type SpecializationSubqueryResult = {
  id: number;
  title: string;
  slug: string;
};

type ProfessionSubqueryResult = {
  id: number;
  title: string;
  slug: string;
};

@Injectable()
export class QueryExpertsUseCase {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDb,
    private readonly presenceService: PresenceService,
    @Inject(consultationConfig.KEY)
    private readonly config: ConfigType<typeof consultationConfig>,
  ) {}

  private get specializationsSubquery() {
    return sql<SpecializationSubqueryResult[]>`COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', ${specializations}.${sql.identifier(specializations.id.name)},
            'title', ${specializations}.${sql.identifier(specializations.title.name)},
            'slug', ${specializations}.${sql.identifier(specializations.slug.name)}
          )
        )
        FROM ${expertSpecializations}
        INNER JOIN ${specializations} ON ${expertSpecializations}.${sql.identifier(expertSpecializations.specialization_id.name)} = ${specializations}.${sql.identifier(specializations.id.name)}
        WHERE ${expertSpecializations}.${sql.identifier(expertSpecializations.expert_id.name)} = ${expertAccounts}.${sql.identifier(expertAccounts.id.name)}
          AND ${specializations}.${sql.identifier(specializations.is_active.name)} = true
      ),
      '[]'::json
    )`;
  }

  private get pricingSubquery() {
    return sql<PricingSubqueryResult | null>`(
      SELECT json_build_object(
        'id', ${expertConsultationPricing}.${sql.identifier(expertConsultationPricing.id.name)},
        'call_price', ${expertConsultationPricing}.${sql.identifier(expertConsultationPricing.call_price.name)},
        'video_call_price', ${expertConsultationPricing}.${sql.identifier(expertConsultationPricing.video_call_price.name)},
        'chat_price', ${expertConsultationPricing}.${sql.identifier(expertConsultationPricing.chat_price.name)},
        'currency', ${expertConsultationPricing}.${sql.identifier(expertConsultationPricing.currency.name)},
        'effective_from', ${expertConsultationPricing}.${sql.identifier(expertConsultationPricing.effective_from.name)}
      )
      FROM ${expertConsultationPricing}
      WHERE ${expertConsultationPricing}.${sql.identifier(expertConsultationPricing.expert_id.name)} = ${expertAccounts}.${sql.identifier(expertAccounts.id.name)}
        AND ${expertConsultationPricing}.${sql.identifier(expertConsultationPricing.is_active.name)} = true
        AND ${expertConsultationPricing}.${sql.identifier(expertConsultationPricing.status.name)} = ${PricingStatus.ACTIVE}
        AND ${expertConsultationPricing}.${sql.identifier(expertConsultationPricing.target_audience.name)} = ${PricingTargetAudience.ALL}
        AND ${expertConsultationPricing}.${sql.identifier(expertConsultationPricing.effective_from.name)} <= CURRENT_TIMESTAMP
        AND (
          ${expertConsultationPricing}.${sql.identifier(expertConsultationPricing.effective_to.name)} IS NULL
          OR ${expertConsultationPricing}.${sql.identifier(expertConsultationPricing.effective_to.name)} > CURRENT_TIMESTAMP
        )
      ORDER BY ${expertConsultationPricing}.${sql.identifier(expertConsultationPricing.effective_from.name)} DESC
      LIMIT 1
    )`;
  }

  private get professionsSubquery() {
    return sql<ProfessionSubqueryResult[]>`COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', ${expertProfessions}.${sql.identifier(expertProfessions.id.name)},
            'title', ${professions}.${sql.identifier(professions.title.name)},
            'slug', ${professions}.${sql.identifier(professions.slug.name)}
          )
        )
        FROM ${expertProfessions}
        INNER JOIN ${professions} ON ${expertProfessions}.${sql.identifier(expertProfessions.profession_id.name)} = ${professions}.${sql.identifier(professions.id.name)}
        WHERE ${expertProfessions}.${sql.identifier(expertProfessions.expert_id.name)} = ${expertAccounts}.${sql.identifier(expertAccounts.id.name)}
      ),
      '[]'::json
    )`;
  }

  async list(query: QueryExpertsDto) {
    const where = this.listWhere(query);

    const [experts, [{ value: total }]] = await Promise.all([
      this.db
        .select({
          id: expertAccounts.id,
          // about: expertAccounts.about,
          languages: expertAccounts.languages,
          name: expertAccounts.name,
          avatar: expertAccounts.avatar,
          experience_in_years: expertAccounts.experience_in_years,
          rating: expertAccounts.rating,
          last_seen_at: expertAccounts.last_seen_at,
          specializations: this.specializationsSubquery,
          pricing: this.pricingSubquery,
        })
        .from(expertAccounts)
        .where(where)
        .limit(query.limit)
        .offset(query.offset),
      this.db.select({ value: count() }).from(expertAccounts).where(where),
    ]);

    const expertIds = experts.map((e) => e.id);
    const statuses = await this.presenceService.getStatuses(expertIds);

    const data = experts.map((expert) => {
      const status = statuses.get(expert.id) || ExpertClientStatus.OFFLINE;
      return {
        ...expert,
        status,
        isAvailableForConsultation: status === ExpertClientStatus.ONLINE,
        lastSeenAt: expert.last_seen_at
          ? expert.last_seen_at.toISOString()
          : null,
        pricing: expert.pricing
          ? toExpertPricingResponse(expert.pricing)
          : null,
      };
    });

    return ApiResponse.paginated(data, query.page, query.limit, total);
  }

  async topRated(limit = 3) {
    const experts = await this.db
      .select({
        id: expertAccounts.id,
        about: expertAccounts.about,
        languages: expertAccounts.languages,
        name: expertAccounts.name,
        avatar: expertAccounts.avatar,
        experience_in_years: expertAccounts.experience_in_years,
        rating: expertAccounts.rating,
        last_seen_at: expertAccounts.last_seen_at,
        specializations: this.specializationsSubquery,
        pricing: this.pricingSubquery,
      })
      .from(expertAccounts)
      .orderBy(desc(expertAccounts.rating))
      .limit(limit);

    const expertIds = experts.map((e) => e.id);
    const statuses = await this.presenceService.getStatuses(expertIds);

    return experts.map((expert) => {
      const status = statuses.get(expert.id) || ExpertClientStatus.OFFLINE;
      return {
        ...expert,
        status,
        isAvailableForConsultation: status === ExpertClientStatus.ONLINE,
        lastSeenAt: expert.last_seen_at
          ? expert.last_seen_at.toISOString()
          : null,
        pricing: expert.pricing
          ? toExpertPricingResponse(expert.pricing)
          : null,
      };
    });
  }

  /**
   * Fetches an approved expert profile and calculates minimum reserve amounts.
   * @param id Expert account identifier.
   * @returns Expert profile with chat and voice reservation requirements.
   * @throws NotFoundException when no approved expert has the identifier.
   */
  async byId(id: number): Promise<ExpertDiscoveryResponseDto> {
    const [account] = await this.db
      .select({
        id: expertAccounts.id,
        fallback_chat_price: expertAccounts.chat_price,
        fallback_call_price: expertAccounts.call_price,
        about: expertAccounts.about,
        languages: expertAccounts.languages,
        name: expertAccounts.name,
        avatar: expertAccounts.avatar,
        experience_in_years: expertAccounts.experience_in_years,
        rating: expertAccounts.rating,
        total_reviews: expertAccounts.total_reviews,
        total_likes: expertAccounts.total_likes,
        is_available: expertAccounts.is_available,
        availability_mode: expertAccounts.availability_mode,
        last_seen_at: expertAccounts.last_seen_at,
        professions: this.professionsSubquery,
        specializations: this.specializationsSubquery,
        pricing: this.pricingSubquery,
      })
      .from(expertAccounts)
      .where(and(eq(expertAccounts.id, Number(id))))
      .limit(1);

    if (!account) throw new NotFoundException("Expert account not found");

    const status = await this.presenceService.getStatus(id);

    const {
      fallback_chat_price: fallbackChatPrice,
      fallback_call_price: fallbackVoicePrice,
      ...profile
    } = account;
    const pricing = account.pricing
      ? toExpertPricingResponse(account.pricing)
      : null;
    const chatPrice = pricing?.chat_price ?? fallbackChatPrice ?? null;
    const voicePrice = pricing?.call_price ?? fallbackVoicePrice ?? null;

    return ExpertDiscoveryResponseDto.fromExpert(
      {
        ...profile,
        status,
        isAvailableForConsultation: status === ExpertClientStatus.ONLINE,
        lastSeenAt:
          status === ExpertClientStatus.OFFLINE
            ? (account.last_seen_at?.toISOString() ?? null)
            : null,
        expert_professions: account.professions,
        professions: account.professions,
        pricing,
      },
      { chat_price: chatPrice, call_price: voicePrice },
      this.config,
    );
  }

  private listWhere(query: QueryExpertsDto): SQL {
    const conditions: SQL[] = [];

    if (query?.q) {
      conditions.push(ilike(expertAccounts.name, `%${query.q}%`));
    }

    if (query?.specializations && query.specializations.length > 0) {
      conditions.push(
        exists(
          this.db
            .select({ one: sql`1` })
            .from(expertSpecializations)
            .innerJoin(
              specializations,
              eq(expertSpecializations.specialization_id, specializations.id),
            )
            .where(
              and(
                eq(expertSpecializations.expert_id, expertAccounts.id),
                eq(specializations.is_active, true),
                inArray(specializations.id, query.specializations.map(Number)),
              ),
            ),
        ),
      );
    }

    if (query?.specializationSlugs && query.specializationSlugs.length > 0) {
      const slugParams = sql.join(
        query.specializationSlugs.map((slug) => sql`${slug}`),
        sql`, `,
      );
      conditions.push(
        sql`COALESCE(${expertAccounts.metadata}::jsonb -> 'specializations', '[]'::jsonb) ?| ARRAY[${slugParams}]::text[]`,
      );
    }

    if (query.minExperience !== undefined) {
      conditions.push(
        gte(expertAccounts.experience_in_years, Number(query.minExperience)),
      );
    }

    if (query.online === "true" || query.onlineOnly === "true") {
      conditions.push(eq(expertAccounts.is_available, true));
    }

    return and(...conditions)!;
  }
}
