/** Features an admin can switch on or off for each plan. */
export const FEATURES = [
  'premium_themes',
  'unlimited_ai',
  'bio_improve',
  'custom_domain',
  'teams',
  'multi_admin',
  'departments',
  'locations',
  'advanced_permissions',
  'white_label',
  'no_badge',
] as const;

export type Feature = (typeof FEATURES)[number];

/** The plan every account starts on and falls back to. */
export const FREE_PLAN_ID = 'free';

export const hasFeature = (plan: { features: string[] }, feature: Feature) =>
  plan.features.includes(feature);
