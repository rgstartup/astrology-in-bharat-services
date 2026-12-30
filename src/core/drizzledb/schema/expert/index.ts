// Expert Account
export { expertAccounts, expertAccountsRelations } from './expert-account.schema';
export type {
  ExpertAccountRow,
  NewExpertAccountRow,
} from './expert-account.schema';

// Expert Onboarding
export {
  expertOnboarding,
  expertOnboardingRelations,
  expertOnboardingStatusEnum,
  DEFAULT_EXPERT_ONBOARDING_TASKS,
} from './expert-onboarding.schema';
export type {
  ExpertOnboardingRow,
  NewExpertOnboardingRow,
  ExpertOnboardingStatus,
  OnboardingTaskKey,
  OnboardingTaskStatus,
  OnboardingTaskState,
  ExpertOnboardingTasks,
} from './expert-onboarding.schema';

// Specializations
export { specializations, specializationsRelations } from './specializations.schema';
export type {
  SpecializationRow,
  NewSpecializationRow,
} from './specializations.schema';

// Professions
export { professions, professionsRelations } from './professions.schema';
export type {
  ProfessionRow,
  NewProfessionRow,
} from './professions.schema';

// Profession Specializations
export {
  professionSpecializations,
  professionSpecializationsRelations,
} from './profession-specializations.schema';
export type {
  ProfessionSpecializationRow,
  NewProfessionSpecializationRow,
} from './profession-specializations.schema';

// Expert Specializations
export {
  expertSpecializations,
  expertSpecializationsRelations,
} from './expert-specializations.schema';
export type {
  ExpertSpecializationRow,
  NewExpertSpecializationRow,
} from './expert-specializations.schema';

// Expert Professions
export { expertProfessions, expertProfessionsRelations } from './expert-professions.schema';
export type {
  ExpertProfessionRow,
  NewExpertProfessionRow,
} from './expert-professions.schema';

// Expert Consultation Pricing
export {
  expertConsultationPricing,
  expertConsultationPricingRelations,
  expertPricingTargetAudienceEnum,
  expertPricingStatusEnum,
} from './expert-consultation-pricing.schema';
export type {
  ExpertConsultationPricingRow,
  NewExpertConsultationPricingRow,
} from './expert-consultation-pricing.schema';

// Expert Astrology Services
export {
  expertAstrologyServices,
  expertAstrologyServicesRelations,
} from './expert-astrology-services.schema';
export type {
  ExpertAstrologyServiceRow,
  NewExpertAstrologyServiceRow,
} from './expert-astrology-services.schema';

// Expert Products
export {
  expertProducts,
  expertProductsRelations,
  expertProductRelationTypeEnum,
} from './expert-products.schema';
export type {
  ExpertProductRow,
  NewExpertProductRow,
} from './expert-products.schema';

// Expert Payout Accounts (relation table linking experts to partner payout accounts)
export {
  expertPayoutAccounts,
  expertPayoutAccountsRelations,
} from './expert-payout-accounts.schema';
export type {
  ExpertPayoutAccountRow,
  NewExpertPayoutAccountRow,
} from './expert-payout-accounts.schema';

// Expert Payout Account Links (linking experts to payout accounts)
export {
  expertPayoutAccountLinks,
  expertPayoutAccountLinksRelations,
} from './expert-payout-account-links.schema';
export type {
  ExpertPayoutAccountLinkRow,
  NewExpertPayoutAccountLinkRow,
} from './expert-payout-account-links.schema';

// Expert Quick Questions
export {
  expertQuickQuestions,
  expertQuickQuestionsRelations,
} from './expert-quick-questions.schema';
export type {
  ExpertQuickQuestionRow,
  NewExpertQuickQuestionRow,
} from './expert-quick-questions.schema';

// Expert Consultation Notes
export {
  expertConsultationNotes,
  expertConsultationNotesRelations,
} from './expert-consultation-notes.schema';
export type {
  ConsultationNoteEntry,
  ExpertConsultationNoteRow,
  NewExpertConsultationNoteRow,
} from './expert-consultation-notes.schema';
