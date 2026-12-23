import { Prisma } from '@prisma/client';
import Stripe from 'stripe';
import { prisma } from '../../config/prisma';
import { stripe } from '../../config/stripe';
import { applyCardLimit } from '../plans/cardLimit';
import { FREE_PLAN_ID } from '../plans/features';
import { planIdFromProduct } from './stripe.catalog';

/** Statuses that keep the plan. While a payment is overdue Stripe is still retrying the card. */
const LIVE_STATUSES = ['active', 'trialing', 'past_due'];

export const isLive = (sub: Stripe.Subscription) => LIVE_STATUSES.includes(sub.status);

/** Stripe does not know the object, for example because it was deleted there. */
export const isMissing = (err: unknown) =>
  (err as Stripe.errors.StripeError).code === 'resource_missing';

/** An account's live subscriptions; the first one, on the highest plan, sets the plan. */
export function findSubscriptions(userId: string, db: Prisma.TransactionClient = prisma) {
  return db.subscription.findMany({
    where: { userId },
    orderBy: [{ plan: { monthlyPrice: 'desc' } }, { createdAt: 'asc' }],
  });
}

/** Lifetime is no longer sold, but a past purchase keeps its plan without a subscription. */
async function planWithoutSubscription(userId: string, tx: Prisma.TransactionClient) {
  const lifetime = await tx.payment.findFirst({ where: { userId, type: 'LIFETIME' } });
  return lifetime ? 'plus' : FREE_PLAN_ID;
}

/** Changes an account's subscriptions one request at a time, then works out its plan again. */
async function changeSubscriptions(
  userId: string,
  change: (tx: Prisma.TransactionClient) => Promise<boolean>,
) {
  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'billing:' + userId}))`;
      if (!(await change(tx))) return;
      const [best] = await findSubscriptions(userId, tx);
      const planId = best?.planId ?? (await planWithoutSubscription(userId, tx));
      await tx.user.update({ where: { id: userId }, data: { planId } });
      await applyCardLimit(userId, tx);
    },
    { maxWait: 10000, timeout: 15000 },
  );
}

/**
 * Forgets finished subscriptions. Does nothing when they are already gone, so a late Stripe
 * event cannot undo a plan given by an administrator.
 */
export async function dropSubscriptions(userId: string, ids: string[]) {
  if (ids.length === 0) return;
  await changeSubscriptions(userId, async (tx) => {
    const { count } = await tx.subscription.deleteMany({ where: { userId, id: { in: ids } } });
    return count > 0;
  });
}

/** Copies a Stripe subscription into the database and moves its owner to the right plan. */
export async function syncSubscription(sub: Stripe.Subscription) {
  const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  const user = await prisma.user.findFirst({ where: { stripeCustomerId: customerId } });
  // The first payment is still being confirmed, so there is nothing to grant yet.
  if (!user || sub.status === 'incomplete') return;
  if (!isLive(sub)) return dropSubscriptions(user.id, [sub.id]);

  const price = sub.items.data[0].price;
  const planId = planIdFromProduct(price.product);
  if (!planId || !(await prisma.plan.findUnique({ where: { id: planId } }))) {
    console.error(`Subscription ${sub.id} is for an unknown product`);
    return;
  }

  const data = {
    planId,
    status: sub.status,
    interval: price.recurring?.interval ?? 'month',
    amount: price.unit_amount ?? 0,
    currentPeriodEnd: new Date(sub.current_period_end * 1000),
    cancelAtPeriodEnd: sub.cancel_at_period_end,
  };
  let earlier: string[] = [];
  await changeSubscriptions(user.id, async (tx) => {
    const known = await findSubscriptions(user.id, tx);
    if (!known.some((s) => s.id === sub.id)) earlier = known.map((s) => s.id);
    await tx.subscription.upsert({
      where: { id: sub.id },
      create: { ...data, id: sub.id, userId: user.id },
      update: data,
    });
    return true;
  });
  if (earlier.length > 0) await cancelDuplicate(user.id, sub.id, earlier);
}

/**
 * A customer has one subscription. When a second one gets through, such as two checkout pages
 * paid at the same moment, the new one is stopped at once and what was paid for it becomes
 * credit for the next invoices.
 */
async function cancelDuplicate(userId: string, id: string, earlier: string[]) {
  if (!stripe) return;
  let hasOther = false;
  for (const other of earlier) {
    const live = await stripe.subscriptions.retrieve(other).catch((err) => {
      if (isMissing(err)) return null;
      throw err;
    });
    if (live && isLive(live)) hasOther = true;
    else await dropSubscriptions(userId, [other]);
  }
  if (!hasOther) return;

  console.warn(`Subscription ${id} duplicates ${earlier.join(', ')} and is cancelled`);
  await stripe.subscriptions.cancel(id, { prorate: true, invoice_now: true }).catch((err) => {
    if (!isMissing(err)) throw err;
  });
  await dropSubscriptions(userId, [id]);
}
