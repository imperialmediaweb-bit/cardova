import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';

/**
 * Applies the plan's card limit to one account: the oldest cards stay online and
 * the rest are hidden, never deleted. Run after anything that changes the plan,
 * its limit or the number of cards.
 */
export async function applyCardLimit(userId: string, db: Prisma.TransactionClient = prisma) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      plan: { select: { cardLimit: true } },
      cards: { select: { id: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
    },
  });
  if (!user) return;

  const online = user.cards.slice(0, user.plan.cardLimit ?? undefined).map((c) => c.id);
  await db.card.updateMany({
    where: { userId, overLimit: true, id: { in: online } },
    data: { overLimit: false },
  });
  await db.card.updateMany({
    where: { userId, overLimit: false, id: { notIn: online } },
    data: { overLimit: true },
  });
}

/** Moves an account to a plan and applies its card limit. */
/**
 * Removes a finished subscription and moves the account to the given plan. Does nothing when it
 * is already gone, so a late Stripe event cannot undo a plan given by an administrator.
 */
export async function endSubscription(subscriptionId: string, userId: string, planId: string) {
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.subscription.deleteMany({ where: { id: subscriptionId } });
    if (count === 0) return;
    await tx.user.update({ where: { id: userId }, data: { planId } });
    await applyCardLimit(userId, tx);
  });
}

export async function setUserPlan(userId: string, planId: string) {
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { planId } });
    await applyCardLimit(userId, tx);
  });
}
