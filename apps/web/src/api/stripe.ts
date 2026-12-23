import type { BillingInterval } from '../lib/plan';
import { client } from './client';

export interface Subscription {
  planId: string;
  status: string;
  interval: BillingInterval;
  /** In cents, before discounts. */
  amount: number;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
}

type Url = { success: boolean; data: { url: string } };
type Message = { success: boolean; data: { message: string } };

export const stripeApi = {
  getSubscription: () =>
    client.get<{
      success: boolean;
      data: { cardCount: number; subscription: Subscription | null };
    }>('/stripe/subscription'),

  createCheckout: (planId: string, interval: BillingInterval) =>
    client.post<Url>('/stripe/checkout', { planId, interval }),

  changePlan: (planId: string, interval: BillingInterval) =>
    client.post<Message>('/stripe/change-plan', { planId, interval }),

  cancel: () => client.post<Message>('/stripe/cancel'),

  resume: () => client.post<Message>('/stripe/resume'),

  createPortal: () => client.post<Url>('/stripe/portal'),
};
