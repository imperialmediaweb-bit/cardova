import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { renameStripeProduct } from '../stripe/stripe.catalog';
import { applyCardLimit } from './cardLimit';
import { FREE_PLAN_ID } from './features';
import type { CreatePlanInput, UpdatePlanInput } from './plan.schema';

const publicFields = {
  id: true,
  name: true,
  description: true,
  monthlyPrice: true,
  annualPrice: true,
  cardLimit: true,
  features: true,
} as const;

function assertPriced(plan: { monthlyPrice: number; annualPrice: number }) {
  if (plan.monthlyPrice === 0 && plan.annualPrice === 0) {
    throw new AppError('Set a monthly or an annual price', 400);
  }
}

export class PlanService {
  /** Plans on sale, in display order. */
  static async listActive() {
    return prisma.plan.findMany({
      where: { active: true },
      orderBy: { sortOrder: 'asc' },
      select: publicFields,
    });
  }

  /** Every plan, with how many accounts are on it. */
  static async listAll() {
    const plans = await prisma.plan.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { _count: { select: { users: true } } },
    });
    return plans.map(({ _count, ...plan }) => ({ ...plan, userCount: _count.users }));
  }

  static async create(data: CreatePlanInput) {
    assertPriced(data);
    const id = data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    if (!id) throw new AppError('Use letters or numbers in the plan name', 400);
    if (await prisma.plan.findUnique({ where: { id } })) {
      throw new AppError('A plan with this name already exists', 409);
    }
    const last = await prisma.plan.aggregate({ _max: { sortOrder: true } });
    return prisma.plan.create({
      data: { ...data, id, sortOrder: data.sortOrder ?? (last._max.sortOrder ?? 0) + 1 },
    });
  }

  /** New prices apply to new subscriptions; limits and features apply to everyone at once. */
  static async update(id: string, data: UpdatePlanInput) {
    const plan = await prisma.plan.findUnique({ where: { id } });
    if (!plan) throw new AppError('Plan not found', 404);

    if (id === FREE_PLAN_ID) {
      if (data.active === false) throw new AppError('The Free plan cannot be deactivated', 400);
      if (data.monthlyPrice || data.annualPrice) {
        throw new AppError('The Free plan cannot have a price', 400);
      }
    } else {
      assertPriced({ ...plan, ...data });
    }

    const updated = await prisma.plan.update({ where: { id }, data });

    if (updated.cardLimit !== plan.cardLimit) {
      const affected = await prisma.user.findMany({
        where: { planId: id, cards: { some: {} } },
        select: { id: true },
      });
      for (const user of affected) await applyCardLimit(user.id);
    }
    if (updated.name !== plan.name) await renameStripeProduct(updated);
    return updated;
  }
}
