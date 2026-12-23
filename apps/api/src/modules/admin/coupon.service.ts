import Stripe from 'stripe';
import { z } from 'zod';
import { AppError } from '../../middleware/errorHandler';
import { requireStripe } from '../stripe/stripe.service';

export const createCouponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{3,30}$/, 'Use 3 to 30 letters or numbers for the code'),
    type: z.enum(['percent', 'amount']),
    /** Percent, or cents for a fixed amount. */
    value: z.number().positive(),
    duration: z.enum(['once', 'repeating', 'forever']),
    /** How many months a "repeating" discount lasts. */
    months: z.number().int().min(1).max(36).optional(),
    maxRedemptions: z.number().int().min(1).optional(),
    expiresAt: z.coerce.date().optional(),
  })
  .refine((c) => c.type !== 'percent' || c.value <= 100, 'A discount cannot be over 100%')
  .refine((c) => c.duration !== 'repeating' || c.months, 'Set how many months the discount lasts')
  .refine((c) => !c.expiresAt || c.expiresAt > new Date(), 'The expiry date must be in the future');

const serialize = (promo: Stripe.PromotionCode) => ({
  id: promo.id,
  code: promo.code,
  active: promo.active,
  percentOff: promo.coupon.percent_off,
  amountOff: promo.coupon.amount_off,
  duration: promo.coupon.duration,
  months: promo.coupon.duration_in_months,
  timesRedeemed: promo.times_redeemed,
  maxRedemptions: promo.max_redemptions,
  expiresAt: promo.expires_at ? new Date(promo.expires_at * 1000).toISOString() : null,
});

/** Discount codes live in Stripe, which checks them at checkout. */
export class CouponService {
  static async list() {
    const codes = await requireStripe().promotionCodes.list({ limit: 100 });
    return codes.data.map(serialize);
  }

  static async create(input: z.infer<typeof createCouponSchema>) {
    const client = requireStripe();
    const existing = await client.promotionCodes.list({ code: input.code, active: true, limit: 1 });
    if (existing.data.length > 0) throw new AppError('This code is already active', 409);

    const coupon = await client.coupons.create({
      name: input.code,
      duration: input.duration,
      ...(input.duration === 'repeating' && { duration_in_months: input.months }),
      ...(input.type === 'percent'
        ? { percent_off: input.value }
        : { amount_off: Math.round(input.value), currency: 'usd' }),
    });
    const promo = await client.promotionCodes.create({
      coupon: coupon.id,
      code: input.code,
      ...(input.maxRedemptions && { max_redemptions: input.maxRedemptions }),
      ...(input.expiresAt && { expires_at: Math.floor(input.expiresAt.getTime() / 1000) }),
    });
    return serialize(promo);
  }

  /** Stops new uses. Customers who already have the discount keep it. */
  static async deactivate(id: string) {
    return serialize(await requireStripe().promotionCodes.update(id, { active: false }));
  }
}
