import type { BillingInterval, Feature } from '../lib/plan';
import { client } from './client';

export interface Plan {
  id: string;
  name: string;
  description: string;
  /** Prices are in cents; 0 means the plan is not sold for that interval. */
  monthlyPrice: number;
  annualPrice: number;
  /** Null means unlimited. */
  cardLimit: number | null;
  features: Feature[];
}

export const plansApi = {
  list: () => client.get<{ success: boolean; data: Plan[] }>('/plans'),
};

export const planPrice = (plan: Plan, interval: BillingInterval) =>
  interval === 'year' ? plan.annualPrice : plan.monthlyPrice;
