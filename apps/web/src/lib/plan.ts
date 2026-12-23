import type { User } from '../stores/authStore';

/** Everything a plan can switch on, with the wording customers see. */
export const FEATURE_LABELS = {
  premium_themes: 'Premium themes',
  unlimited_ai: 'Unlimited AI writing',
  bio_improve: 'AI bio improvement',
  custom_domain: 'Custom domain',
  teams: 'Company and employees',
  multi_admin: 'Multiple administrators',
  departments: 'Departments',
  locations: 'Business locations',
  advanced_permissions: 'Advanced permissions',
  no_badge: 'No Cardova badge',
  white_label: 'White-label',
} as const;

export type Feature = keyof typeof FEATURE_LABELS;
export type BillingInterval = 'month' | 'year';

export const FREE_PLAN_ID = 'free';

/** What every plan includes, Free too. */
export const BASE_FEATURES = ['QR, NFC and link sharing', 'Lead form and analytics'];

export const hasFeature = (user: User | null, feature: Feature) =>
  !!user?.plan.features.includes(feature);

export const isPaid = (user: User | null) => !!user && user.plan.id !== FREE_PLAN_ID;

/** White-label is set up through the API, so it is not advertised to customers. */
export const advertisedFeatures = (features: Feature[]) =>
  (Object.keys(FEATURE_LABELS) as Feature[])
    .filter((f) => f !== 'white_label' && features.includes(f))
    .map((f) => FEATURE_LABELS[f]);

/** Cents to "$9.99", without decimals for whole dollars. */
export const formatPrice = (cents: number) =>
  `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;

export const cardLimitLabel = (limit: number | null) =>
  limit === null ? 'Unlimited cards' : limit === 1 ? '1 card' : `Up to ${limit} cards`;
