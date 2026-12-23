import type { Plan } from '@prisma/client';
import Stripe from 'stripe';
import { stripe } from '../../config/stripe';

export type BillingInterval = 'month' | 'year';

/**
 * Each plan is one Stripe product with an id derived from the plan, created on
 * first use. Prices are sent along with every purchase, so nothing has to be set
 * up in the Stripe dashboard and the admin panel stays the only place to edit them.
 */
const PRODUCT_PREFIX = 'cardova_';
const productId = (planId: string) => PRODUCT_PREFIX + planId;

export function planIdFromProduct(product: string | { id: string }): string | null {
  const id = typeof product === 'string' ? product : product.id;
  return id.startsWith(PRODUCT_PREFIX) ? id.slice(PRODUCT_PREFIX.length) : null;
}

export const planPrice = (plan: Plan, interval: BillingInterval) =>
  interval === 'year' ? plan.annualPrice : plan.monthlyPrice;

export async function planPriceData(client: Stripe, plan: Plan, interval: BillingInterval) {
  try {
    await client.products.create({ id: productId(plan.id), name: `Cardova ${plan.name}` });
  } catch (err) {
    if ((err as Stripe.errors.StripeError).code !== 'resource_already_exists') throw err;
  }
  return {
    currency: 'usd',
    product: productId(plan.id),
    unit_amount: planPrice(plan, interval),
    recurring: { interval },
  };
}

/** Keeps the name on future invoices in step. The product may not exist yet, which is fine. */
export async function renameStripeProduct(plan: Plan) {
  await stripe?.products
    .update(productId(plan.id), { name: `Cardova ${plan.name}` })
    .catch(() => undefined);
}
