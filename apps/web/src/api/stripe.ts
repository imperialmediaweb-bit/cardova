import { client } from './client';

export const stripeApi = {
  createCheckout: (plan: 'monthly') =>
    client.post<{ success: boolean; data: { url: string } }>('/stripe/checkout', { plan }),

  createPortal: () => client.post<{ success: boolean; data: { url: string } }>('/stripe/portal'),
};
