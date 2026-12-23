import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { setUserPlan } from '../plans/cardLimit';
import { FREE_PLAN_ID } from '../plans/features';
import { releaseAccount } from '../company/members.service';
import { StripeService } from '../stripe/stripe.service';

const planName = { select: { id: true, name: true } } as const;
const cardFields = { id: true, username: true, cardType: true, companyId: true } as const;
const subscriptionFields = {
  select: {
    id: true,
    plan: planName,
    status: true,
    interval: true,
    amount: true,
    currentPeriodEnd: true,
    cancelAtPeriodEnd: true,
  },
} as const;

/** Recurring revenue in dollars, before discounts. */
async function getRecurringRevenue() {
  const groups = await prisma.subscription.groupBy({
    by: ['interval'],
    where: { status: 'active' },
    _sum: { amount: true },
    _count: true,
  });
  const of = (interval: string) => groups.find((g) => g.interval === interval);
  const monthly = of('month')?._sum.amount ?? 0;
  const annual = of('year')?._sum.amount ?? 0;
  const mrr = monthly + annual / 12;
  return {
    mrr: Math.round(mrr) / 100,
    arr: Math.round(mrr * 12) / 100,
    monthlySubscriptions: of('month')?._count ?? 0,
    annualSubscriptions: of('year')?._count ?? 0,
  };
}

export class AdminService {
  static async getDashboardStats() {
    const [totalUsers, paidUsers, totalCards, totalViews, recentUsers, recurring] =
      await Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { planId: { not: FREE_PLAN_ID } } }),
        prisma.card.count(),
        prisma.cardView.count(),
        prisma.user.findMany({
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: { id: true, name: true, email: true, plan: planName, createdAt: true },
        }),
        getRecurringRevenue(),
      ]);

    // Revenue from payments
    const revenue = await prisma.payment.aggregate({
      _sum: { amount: true },
    });

    // Users by day (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const newUsersLast30 = await prisma.user.count({
      where: { createdAt: { gte: thirtyDaysAgo } },
    });

    return {
      totalUsers,
      paidUsers,
      totalCards,
      totalViews,
      totalRevenue: (revenue._sum.amount || 0) / 100, // cents to dollars
      ...recurring,
      newUsersLast30,
      recentUsers: recentUsers.map((u) => ({
        ...u,
        createdAt: u.createdAt.toISOString(),
      })),
    };
  }

  static async listUsers(page: number = 1, limit: number = 20, search?: string) {
    const where = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' as const } },
            { email: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          plan: planName,
          subscriptions: subscriptionFields,
          emailVerified: true,
          aiCreditsUsed: true,
          createdAt: true,
          cards: { select: cardFields, orderBy: { createdAt: 'asc' } },
          // Cards given by a company sit in its owner's account.
          membership: { select: { cards: { select: cardFields, orderBy: { createdAt: 'asc' } } } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return {
      users: users.map(({ membership, cards, ...u }) => ({
        ...u,
        cards: [
          ...cards,
          ...(membership?.cards ?? []).filter((c) => !cards.some((own) => own.id === c.id)),
        ],
        createdAt: u.createdAt.toISOString(),
      })),
      total,
      pages: Math.ceil(total / limit),
      page,
    };
  }

  static async getUser(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        plan: planName,
        subscriptions: subscriptionFields,
        emailVerified: true,
        aiCreditsUsed: true,
        stripeCustomerId: true,
        createdAt: true,
        cards: true,
        payments: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!user) throw new AppError('User not found', 404);

    return {
      ...user,
      createdAt: user.createdAt.toISOString(),
    };
  }

  static async updateUser(userId: string, data: { role?: string; planId?: string }) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError('User not found', 404);

    if (data.planId !== undefined) {
      if (!(await prisma.plan.findUnique({ where: { id: data.planId } }))) {
        throw new AppError('Plan not found', 404);
      }
      // A plan given here is free of charge, so Stripe must stop billing first.
      await StripeService.endBilling(userId);
      await prisma.subscription.deleteMany({ where: { userId } });
      await setUserPlan(userId, data.planId);
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { ...(data.role !== undefined && { role: data.role }) },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        plan: planName,
        createdAt: true,
      },
    });

    return { ...updated, createdAt: updated.createdAt.toISOString() };
  }

  static async deleteUser(userId: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError('User not found', 404);
    if (user.role === 'admin') throw new AppError('Cannot delete admin user', 400);

    await StripeService.endBilling(userId);
    await prisma.$transaction(async (tx) => {
      await releaseAccount(tx, userId);
      await tx.user.delete({ where: { id: userId } });
    });
    return { message: 'User deleted' };
  }
}
