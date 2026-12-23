import type { Plan } from '@prisma/client';
import Stripe from 'stripe';
import { stripe } from '../../config/stripe';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { AppError } from '../../middleware/errorHandler';
import { sendPaymentFailedEmail, sendUpgradeEmail } from '../../utils/email';
import { BillingInterval, planIdFromProduct, planPrice, planPriceData } from './stripe.catalog';
import {
  dropSubscriptions,
  findSubscriptions,
  isLive,
  isMissing,
  syncSubscription,
} from './subscription.sync';

export function requireStripe(): Stripe {
  if (!stripe) throw new AppError('Stripe is not configured', 503);
  return stripe;
}

async function getPlanOnSale(planId: string, interval: BillingInterval): Promise<Plan> {
  const plan = await prisma.plan.findUnique({ where: { id: planId } });
  if (!plan || !plan.active || planPrice(plan, interval) === 0) {
    throw new AppError('This plan is not available', 400);
  }
  return plan;
}

async function getSubscription(userId: string) {
  const [subscription] = await findSubscriptions(userId);
  if (!subscription) throw new AppError('You have no active subscription', 400);
  return subscription;
}

/**
 * Leaves a customer free to subscribe, or refuses. Stripe is asked directly: a subscription
 * may exist there before its webhook arrives here, or be gone without us having heard.
 */
async function assertCanSubscribe(client: Stripe, userId: string, customerId: string) {
  const { data } = await client.subscriptions.list({ customer: customerId, limit: 100 });
  const live = data.filter(isLive);
  if (live.length > 0) {
    for (const sub of live) await syncSubscription(sub);
    throw new AppError('You already have a subscription. Change its plan instead.', 409);
  }
  await dropSubscriptions(
    userId,
    (await findSubscriptions(userId)).map((s) => s.id),
  );

  // Checkout pages left open in other tabs could be paid as well, so they are closed.
  const open = await client.checkout.sessions.list({ customer: customerId, status: 'open' });
  for (const session of open.data) {
    await client.checkout.sessions.expire(session.id).catch((err) => {
      console.error(`Checkout ${session.id} could not be closed:`, err.message);
    });
  }
}

const perMonth = (amount: number, interval: string) => (interval === 'year' ? amount / 12 : amount);

export class StripeService {
  /** Starts a first subscription on Stripe's checkout page. */
  static async createCheckout(userId: string, planId: string, interval: BillingInterval) {
    const client = requireStripe();
    const plan = await getPlanOnSale(planId, interval);

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError('User not found', 404);

    let customerId = user.stripeCustomerId;
    if (customerId) {
      await assertCanSubscribe(client, userId, customerId);
    } else {
      const customer = await client.customers.create({
        email: user.email,
        name: user.name,
        metadata: { userId: user.id },
      });
      customerId = customer.id;
      await prisma.user.update({ where: { id: userId }, data: { stripeCustomerId: customerId } });
    }

    const session = await client.checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      line_items: [{ price_data: await planPriceData(client, plan, interval), quantity: 1 }],
      allow_promotion_codes: true,
      success_url: `${env.CLIENT_URL}/dashboard?upgraded=true`,
      cancel_url: `${env.CLIENT_URL}/billing`,
      metadata: { userId: user.id, planId: plan.id },
    });

    return { url: session.url };
  }

  /**
   * Upgrades or downgrades the current subscription. Upgrades are charged right
   * away for the rest of the period; downgrades leave a credit for the next invoice. Cards
   * over the new limit go offline, newest first, and none are deleted.
   */
  static async changePlan(userId: string, planId: string, interval: BillingInterval) {
    const client = requireStripe();
    const current = await getSubscription(userId);
    const plan = await getPlanOnSale(planId, interval);
    if (current.planId === plan.id && current.interval === interval) {
      throw new AppError('You are already on this plan', 400);
    }

    const isUpgrade =
      perMonth(planPrice(plan, interval), interval) > perMonth(current.amount, current.interval);
    const live = await client.subscriptions.retrieve(current.id);
    try {
      const updated = await client.subscriptions.update(current.id, {
        items: [
          { id: live.items.data[0].id, price_data: await planPriceData(client, plan, interval) },
        ],
        cancel_at_period_end: false,
        proration_behavior: isUpgrade ? 'always_invoice' : 'create_prorations',
        payment_behavior: 'error_if_incomplete',
      });
      await syncSubscription(updated);
    } catch (err) {
      if (err instanceof Stripe.errors.StripeCardError) {
        throw new AppError('Your card was declined. Update it under Manage payment.', 402);
      }
      throw err;
    }
    const hidden = await prisma.card.count({ where: { userId, overLimit: true } });
    return {
      message:
        hidden > 0
          ? `You are now on ${plan.name}. ${hidden} ${hidden === 1 ? 'card is' : 'cards are'} over its limit and offline.`
          : `You are now on ${plan.name}`,
    };
  }

  /** Stops (or resumes) renewal. The plan stays active until the paid period ends. */
  static async setCancelAtPeriodEnd(userId: string, cancel: boolean) {
    const client = requireStripe();
    const current = await getSubscription(userId);
    // Cancelling must leave nothing that still charges; resuming brings back one.
    const targets = cancel ? await findSubscriptions(userId) : [current];
    for (const { id } of targets) {
      await syncSubscription(
        await client.subscriptions.update(id, { cancel_at_period_end: cancel }),
      );
    }
    return { message: cancel ? 'Subscription cancelled' : 'Subscription resumed' };
  }

  /** Ends billing at once: before an account is deleted, or when an administrator gives a plan. */
  static async endBilling(userId: string) {
    for (const { id } of await findSubscriptions(userId)) {
      try {
        await requireStripe().subscriptions.cancel(id);
      } catch (err) {
        if (!isMissing(err)) throw err;
      }
    }
  }

  static async getSubscription(userId: string) {
    const [[subscription], cardCount] = await Promise.all([
      findSubscriptions(userId),
      prisma.card.count({ where: { userId } }),
    ]);
    return {
      cardCount,
      subscription: subscription
        ? {
            planId: subscription.planId,
            status: subscription.status,
            interval: subscription.interval,
            amount: subscription.amount,
            currentPeriodEnd: subscription.currentPeriodEnd.toISOString(),
            cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
          }
        : null,
    };
  }

  /** Stripe's own page for cards on file and invoices. */
  static async createPortal(userId: string) {
    const client = requireStripe();

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError('User not found', 404);
    if (!user.stripeCustomerId) throw new AppError('No billing account found', 400);

    const session = await client.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: `${env.CLIENT_URL}/billing`,
    });

    return { url: session.url };
  }

  static async handleWebhook(payload: Buffer, signature: string) {
    const client = requireStripe();
    if (!env.STRIPE_WEBHOOK_SECRET) throw new AppError('Stripe webhook secret not configured', 503);

    let event: Stripe.Event;
    try {
      event = client.webhooks.constructEvent(payload, signature, env.STRIPE_WEBHOOK_SECRET);
    } catch (err) {
      throw new AppError('Invalid webhook signature', 400);
    }

    // Read the object again instead of trusting the event: events can arrive late or out of
    // order, and their format follows the Stripe account's API version, not ours.
    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        await syncSubscription(
          await client.subscriptions.retrieve((event.data.object as Stripe.Subscription).id),
        );
        break;
      case 'invoice.paid': {
        const invoice = await client.invoices.retrieve((event.data.object as Stripe.Invoice).id);
        // The payment may settle an overdue subscription, so its status is read again too.
        await syncInvoiceSubscription(client, invoice);
        await recordPayment(invoice);
        break;
      }
      case 'invoice.payment_failed': {
        const invoice = await client.invoices.retrieve((event.data.object as Stripe.Invoice).id);
        console.error(`Payment failed for Stripe customer ${invoice.customer}`);
        await syncInvoiceSubscription(client, invoice);
        await notifyFailedPayment(invoice);
        break;
      }
    }
  }
}

const subscriptionOf = ({ subscription }: Stripe.Invoice) =>
  typeof subscription === 'string' ? subscription : subscription?.id;

async function syncInvoiceSubscription(client: Stripe, invoice: Stripe.Invoice) {
  const id = subscriptionOf(invoice);
  if (id) await syncSubscription(await client.subscriptions.retrieve(id));
}

/** Tells the customer once per unpaid renewal, however often Stripe retries or repeats it. */
async function notifyFailedPayment(invoice: Stripe.Invoice) {
  const id = subscriptionOf(invoice);
  if (!id || invoice.billing_reason !== 'subscription_cycle' || invoice.status === 'paid') return;
  const { count } = await prisma.subscription.updateMany({
    where: { id, OR: [{ failedInvoiceId: null }, { failedInvoiceId: { not: invoice.id } }] },
    data: { failedInvoiceId: invoice.id },
  });
  if (count === 0) return;
  const { user, plan } = await prisma.subscription.findUniqueOrThrow({
    where: { id },
    include: { user: true, plan: true },
  });
  sendPaymentFailedEmail(user.email, user.name, plan.name).catch((err) =>
    console.error('The failed payment email could not be sent:', err.message),
  );
}

/** Records a paid invoice once, even when Stripe delivers the event again. */
async function recordPayment(invoice: Stripe.Invoice) {
  const user = await prisma.user.findFirst({
    where: { stripeCustomerId: invoice.customer as string },
  });
  if (!user) return;

  const isFirstInvoice = invoice.billing_reason === 'subscription_create';
  if (await prisma.payment.findUnique({ where: { stripeId: invoice.id } })) return;
  await prisma.payment.create({
    data: {
      userId: user.id,
      stripeId: invoice.id,
      amount: invoice.amount_paid,
      type: invoice.lines.data[0]?.price?.recurring?.interval === 'year' ? 'ANNUAL' : 'MONTHLY',
    },
  });

  const subscriptionId = subscriptionOf(invoice);
  // A duplicate subscription is already cancelled by now, so it is not announced.
  const stands =
    !subscriptionId || (await prisma.subscription.count({ where: { id: subscriptionId } })) > 0;
  if (isFirstInvoice && stands) {
    const product = invoice.lines.data[0]?.price?.product;
    const planId = product && planIdFromProduct(product);
    const plan = planId ? await prisma.plan.findUnique({ where: { id: planId } }) : null;
    if (plan) {
      sendUpgradeEmail(user.email, user.name, plan.name).catch(() => {});
    }
  }
}
