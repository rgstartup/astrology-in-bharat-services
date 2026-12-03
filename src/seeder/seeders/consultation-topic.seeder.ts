import { Seeder } from 'typeorm-extension';
import { DataSource } from 'typeorm';

interface SeedConsultationTopic {
  title: string;
  slug: string;
  description: string;
  sort_order: number;
  is_active: boolean;
}

/**
 * Seeds canonical consultation topics into `taxonomy.consultation_topics`.
 */
export class ConsultationTopicSeeder implements Seeder {
  /**
   * Upserts the default consultation topics keyed by unique `slug`.
   *
   * @param {DataSource} dataSource - Active TypeORM DataSource used by the seeder runner.
   * @returns {Promise<void>}
   */
  async run(dataSource: DataSource): Promise<void> {
    const topics: SeedConsultationTopic[] = [
      {
        title: 'Love & Relationships',
        slug: 'love-relationships',
        description: 'Compatibility, breakup & soulmates',
        sort_order: 1,
        is_active: true,
      },
      {
        title: 'Career & Profession',
        slug: 'career-profession',
        description: 'Promotion, job change & growth',
        sort_order: 2,
        is_active: true,
      },
      {
        title: 'Money & Wealth',
        slug: 'money-wealth',
        description: 'Investments, debts & abundance',
        sort_order: 3,
        is_active: true,
      },
      {
        title: 'Health & Vitality',
        slug: 'health-vitality',
        description: 'Wellness, mental peace & energy',
        sort_order: 4,
        is_active: true,
      },
      {
        title: 'Marriage & Kundli',
        slug: 'marriage-kundli',
        description: 'Manglik dosha, timing & spouse',
        sort_order: 5,
        is_active: true,
      },
      {
        title: 'Business & Trade',
        slug: 'business-trade',
        description: 'New venture, profits & partnership',
        sort_order: 6,
        is_active: true,
      },
      {
        title: 'Education & Exams',
        slug: 'education-exams',
        description: 'Higher studies, competitive exams',
        sort_order: 7,
        is_active: true,
      },
      {
        title: 'Spiritual Remedies',
        slug: 'spiritual-remedies',
        description: 'Puja, gemstones, mantras & peace',
        sort_order: 8,
        is_active: true,
      },
    ];

    for (const topic of topics) {
      await dataSource.query(
        `
        INSERT INTO taxonomy.consultation_topics
          (title, slug, description, is_active, sort_order, updated_at)
        VALUES ($1, $2, $3, $4, $5, NOW())
        ON CONFLICT (slug) DO UPDATE SET
          title = EXCLUDED.title,
          description = EXCLUDED.description,
          is_active = EXCLUDED.is_active,
          sort_order = EXCLUDED.sort_order,
          updated_at = NOW()
        `,
        [
          topic.title,
          topic.slug,
          topic.description,
          topic.is_active,
          topic.sort_order,
        ],
      );
    }

    console.log(
      `[ConsultationTopicSeeder] Finished. Upserted ${topics.length} topics into taxonomy.consultation_topics.`,
    );
  }
}
