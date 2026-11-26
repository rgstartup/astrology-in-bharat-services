import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '@/core/drizzledb/drizzle.constants';
import type { DrizzleDb } from '@/core/drizzledb/drizzle.types';
import {
  consultations,
  tags,
  type ConsultationNoteEntry,
} from '@/core/drizzledb/schema';

/**
 * Normalizes tag strings to unique lowercased tokens.
 *
 * @param rawTags - Incoming tag strings.
 * @returns Deduplicated lowercased tags.
 */
export function normalizeTags(rawTags: string[]): string[] {
  const unique = new Set<string>();
  for (const tag of rawTags) {
    const normalized = tag.trim().toLowerCase();
    if (normalized) {
      unique.add(normalized);
    }
  }
  return Array.from(unique);
}

/**
 * Upserts astrologer consultation notes and/or lowercased tags.
 * Stores in consultations.consultations.metadata (notes, tags, entries).
 */
@Injectable()
export class UpsertConsultationNotesUseCase {
  constructor(
    @Inject(DRIZZLE)
    private readonly db: DrizzleDb,
  ) {}

  async execute(
    consultationId: number,
    expertId: number,
    note?: string,
    rawTags?: string[],
    rawEntries?: ConsultationNoteEntry[],
  ): Promise<{
    note: string;
    entries: ConsultationNoteEntry[];
    tags: string[];
    updatedAt: string;
  }> {
    if (note === undefined && rawTags === undefined && rawEntries === undefined) {
      throw new BadRequestException('Either note, entries, or tags must be provided');
    }

    const [consultation] = await this.db
      .select({
        id: consultations.id,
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
      throw new ForbiddenException('Not authorized to edit notes for this consultation');
    }

    const normalizedTags =
      rawTags !== undefined ? normalizeTags(rawTags) : undefined;
    const normalizedEntries =
      rawEntries !== undefined
        ? rawEntries
            .map((entry) => ({
              id: entry.id.trim(),
              text: entry.text.trim(),
              createdAt: entry.createdAt,
            }))
            .filter((entry) => Boolean(entry.id && entry.text))
        : undefined;
    const derivedNote =
      note !== undefined
        ? note
        : normalizedEntries !== undefined
          ? normalizedEntries.map((e) => e.text).join('\n\n')
          : undefined;
    const now = new Date();

    // Ensure taxonomy tags exist
    if (normalizedTags && normalizedTags.length > 0) {
      await this.db
        .insert(tags)
        .values(normalizedTags.map((name) => ({ name })))
        .onConflictDoNothing();
    }

    // Read current metadata
    const currentMetadata = (consultation.metadata as Record<string, unknown>) ?? {};

    // Build updated metadata
    const updatedMetadata: Record<string, unknown> = { ...currentMetadata };
    if (derivedNote !== undefined) updatedMetadata.note = derivedNote;
    if (normalizedEntries !== undefined) updatedMetadata.notes = normalizedEntries;
    if (normalizedTags !== undefined) updatedMetadata.tags = normalizedTags;
    updatedMetadata.updatedAt = now.toISOString();

    // Write back
    await this.db
      .update(consultations)
      .set({ metadata: updatedMetadata })
      .where(eq(consultations.id, consultationId));

    // Read back for response
    const savedNote = (updatedMetadata.note as string) ?? derivedNote ?? '';
    const savedEntries = Array.isArray(updatedMetadata.notes)
      ? (updatedMetadata.notes as ConsultationNoteEntry[])
      : (normalizedEntries ?? []);
    const savedTags = Array.isArray(updatedMetadata.tags)
      ? (updatedMetadata.tags as string[])
      : (normalizedTags ?? []);

    return {
      note: savedNote,
      entries: savedEntries,
      tags: savedTags,
      updatedAt: now.toISOString(),
    };
  }
}