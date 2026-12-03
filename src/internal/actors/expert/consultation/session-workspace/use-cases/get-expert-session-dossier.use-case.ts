import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { DRIZZLE } from '@/core/drizzledb/drizzle.constants';
import type { DrizzleDb } from '@/core/drizzledb/drizzle.types';
import {
  clientAccounts,
  consultations,
  consultationTopics,
  legacyConsultationTopics,
  type ConsultationNoteEntry,
} from '@/core/drizzledb/schema';

export interface ExpertSessionDossier {
  consultationId: number;
  client: {
    id: number;
    name: string;
    avatar: string | null;
    gender: string;
    dateOfBirth: string | null;
    timeOfBirth: string | null;
    placeOfBirth: string | null;
    rashi: string | null;
    nakshatra: string | null;
    lagna: string | null;
    favTopics: Array<{ id: number; title: string; slug: string }>;
  };
  notes: {
    note: string;
    entries: ConsultationNoteEntry[];
    tags: string[];
    updatedAt: string | null;
  };
}

/**
 * Loads the full client Vedic dossier, favorite `consultation_topics`,
 * and existing `expert_consultation_notes` for an expert's session.
 */
@Injectable()
export class GetExpertSessionDossierUseCase {
  constructor(
    @Inject(DRIZZLE)
    private readonly db: DrizzleDb,
  ) {}

  /**
   * Fetches client profile, Vedic birth fields, favorite topics, and saved notes.
   *
   * @param consultationId - Consultation ID.
   * @param expertId - Authenticated expert account ID.
   * @returns Structured `ExpertSessionDossier`.
   * @throws NotFoundException When the consultation or client account does not exist.
   * @throws ForbiddenException When the consultation does not belong to the expert.
   */
  async execute(
    consultationId: number,
    expertId: number,
  ): Promise<ExpertSessionDossier> {
    const [consultation] = await this.db
      .select({
        id: consultations.id,
        client_id: consultations.client_id,
        expert_id: consultations.expert_id,
        metadata: consultations.metadata,
      })
      .from(consultations)
      .where(eq(consultations.id, consultationId))
      .limit(1);

    if (!consultation) {
      throw new NotFoundException('Consultation not found');
    }

    if (consultation.expert_id !== expertId) {
      throw new ForbiddenException('Not authorized to access this consultation dossier');
    }

    const [client] = await this.db
      .select({
        id: clientAccounts.id,
        name: clientAccounts.name,
        first_name: clientAccounts.first_name,
        last_name: clientAccounts.last_name,
        avatar: clientAccounts.avatar,
        gender: clientAccounts.gender,
        date_of_birth: clientAccounts.date_of_birth,
        time_of_birth: clientAccounts.time_of_birth,
        place_of_birth: clientAccounts.place_of_birth,
        preferences: clientAccounts.preferences,
        metadata: clientAccounts.metadata,
      })
      .from(clientAccounts)
      .where(eq(clientAccounts.id, consultation.client_id))
      .limit(1);

    if (!client) {
      throw new NotFoundException('Client account not found');
    }

    const topicSlugs = Array.isArray(client.metadata?.consultation_topics)
      ? client.metadata.consultation_topics.filter(
          (slug): slug is string => typeof slug === 'string' && slug.length > 0,
        )
      : [];

    const topicIds = Array.isArray(client.preferences?.topics)
      ? client.preferences.topics.filter((id): id is number => typeof id === 'number')
      : [];

    let favTopics: Array<{ id: number; title: string; slug: string }> = [];
    if (topicSlugs.length > 0) {
      favTopics = await this.db
        .select({
          id: consultationTopics.id,
          title: consultationTopics.title,
          slug: consultationTopics.slug,
        })
        .from(consultationTopics)
        .where(inArray(consultationTopics.slug, topicSlugs));
    } else if (topicIds.length > 0) {
      favTopics = await this.db
        .select({
          id: legacyConsultationTopics.id,
          title: legacyConsultationTopics.title,
          slug: legacyConsultationTopics.slug,
        })
        .from(legacyConsultationTopics)
        .where(inArray(legacyConsultationTopics.id, topicIds));
    }

    const metadata = (consultation.metadata as Record<string, unknown>) ?? {};
    const savedNote = {
      note: (metadata.note as string) ?? '',
      entries: Array.isArray(metadata.notes) ? metadata.notes : [],
      tags: Array.isArray(metadata.tags) ? metadata.tags : [],
      updated_at: metadata.updatedAt ? new Date(metadata.updatedAt as string) : null,
    };

    const displayName =
      client.name ||
      [client.first_name, client.last_name].filter(Boolean).join(' ') ||
      'Client';

    const rawEntries = Array.isArray(savedNote?.entries) ? savedNote.entries : [];
    const fallbackNote = savedNote?.note ?? '';
    const entries: ConsultationNoteEntry[] =
      rawEntries.length > 0
        ? rawEntries
        : fallbackNote.trim()
          ? [
              {
                id: 'legacy-note',
                text: fallbackNote,
                createdAt: savedNote?.updated_at
                  ? savedNote.updated_at.toISOString()
                  : new Date().toISOString(),
              },
            ]
          : [];

    return {
      consultationId,
      client: {
        id: client.id,
        name: displayName,
        avatar: client.avatar ?? null,
        gender: client.gender,
        dateOfBirth: client.date_of_birth
          ? client.date_of_birth.toISOString().slice(0, 10)
          : null,
        timeOfBirth: client.time_of_birth ?? null,
        placeOfBirth: client.place_of_birth ?? null,
        rashi: null,
        nakshatra: null,
        lagna: null,
        favTopics,
      },
      notes: {
        note: fallbackNote,
        entries,
        tags: Array.isArray(savedNote?.tags) ? savedNote.tags : [],
        updatedAt: savedNote?.updated_at ? savedNote.updated_at.toISOString() : null,
      },
    };
  }
}
