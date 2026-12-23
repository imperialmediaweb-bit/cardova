import Stripe from 'stripe';
import { prisma } from '../../config/prisma';
import { setUserPlan } from '../plans/cardLimit';
import { FREE_PLAN_ID } from '../plans/features';
import { planIdFromProduct } from './stripe.catalog';

/** Statuses that keep the plan. While a payment is overdue Stripe is still retrying the card. */
const LIVE_STATUSES = ['active', 'trialing', 'past_due'];

/** Lifetime is no longer sold, but a past purchase keeps its plan without a subscription. */
async function planWithoutSubscription(userId: string) {
  const lifetime = await prisma.payment.findFirst({ where: { userId, type: 'LIFETIME' } });
  return lifetime ? 'plus' : FREE_PLAN_ID;
}

/** Copies a Stripe subscription into the database and moves its owner to the right plan. */
export async function syncSubscription(sub: Stripe.Subscription) {
  const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  const user = await prisma.user.findFirst({
    where: { stripeCustomerId: customerId },
    include: { subscription: true },
  });
  // The first payment is still being confirmed, so there is nothing to grant yet.
  if (!user || sub.status === 'incomplete') return;

  if (!LIVE_STATUSES.includes(sub.status)) {
    // Late events about an old subscription must not touch the current one.
    if (user.subscription && user.subscription.id !== sub.id) return;
    await prisma.subscription.deleteMany({ where: { id: sub.id } });
    await setUserPlan(user.id, await planWithoutSubscription(user.id));
    return;
  }

  const price = sub.items.data[0].price;
  const planId = planIdFromProduct(price.product);
  if (!planId || !(await prisma.plan.findUnique({ where: { id: planId } }))) {
    console.error(`Subscription ${sub.id} is for an unknown product`);
    return;
  }

  const data = {
    id: sub.id,
    planId,
    status: sub.status,
    interval: price.recurring?.interval ?? 'month',
    amount: price.unit_amount ?? 0,
    currentPeriodEnd: new Date(sub.current_period_end * 1000),
    cancelAtPeriodEnd: sub.cancel_at_period_end,
  };
  await prisma.subscription.upsert({
    where: { userId: user.id },
    create: { ...data, userId: user.id },
    update: data,
  });
  await setUserPlan(user.id, planId);
}
