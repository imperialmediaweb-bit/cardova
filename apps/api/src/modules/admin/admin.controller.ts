import { Request, Response } from 'express';
import { z } from 'zod';
import { createPlanSchema, updatePlanSchema } from '../plans/plan.schema';
import { PlanService } from '../plans/plan.service';
import { StripeService } from '../stripe/stripe.service';
import { AdminService } from './admin.service';
import { CouponService, createCouponSchema } from './coupon.service';

export class AdminController {
  static async getDashboardStats(_req: Request, res: Response) {
    const stats = await AdminService.getDashboardStats();
    res.json({ success: true, data: stats });
  }

  static async listUsers(req: Request, res: Response) {
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
    const search = req.query.search as string | undefined;
    const result = await AdminService.listUsers(page, limit, search);
    res.json({ success: true, data: result });
  }

  static async getUser(req: Request, res: Response) {
    const { userId } = req.params;
    const user = await AdminService.getUser(userId);
    res.json({ success: true, data: user });
  }

  static async updateUser(req: Request, res: Response) {
    const { userId } = req.params;
    const data = z
      .object({
        role: z.enum(['user', 'admin']).optional(),
        planId: z.string().min(1).max(60).optional(),
      })
      .parse(req.body);
    const user = await AdminService.updateUser(userId, data);
    res.json({ success: true, data: user });
  }

  static async deleteUser(req: Request, res: Response) {
    const { userId } = req.params;
    const result = await AdminService.deleteUser(userId);
    res.json({ success: true, data: result });
  }

  static async setSubscriptionRenewal(req: Request, res: Response) {
    const { cancel } = z.object({ cancel: z.boolean() }).parse(req.body);
    const result = await StripeService.setCancelAtPeriodEnd(req.params.userId, cancel);
    res.json({ success: true, data: result });
  }

  static async listPlans(_req: Request, res: Response) {
    res.json({ success: true, data: await PlanService.listAll() });
  }

  static async createPlan(req: Request, res: Response) {
    const plan = await PlanService.create(createPlanSchema.parse(req.body));
    res.status(201).json({ success: true, data: plan });
  }

  static async updatePlan(req: Request, res: Response) {
    const plan = await PlanService.update(req.params.planId, updatePlanSchema.parse(req.body));
    res.json({ success: true, data: plan });
  }

  static async listCoupons(_req: Request, res: Response) {
    res.json({ success: true, data: await CouponService.list() });
  }

  static async createCoupon(req: Request, res: Response) {
    const coupon = await CouponService.create(createCouponSchema.parse(req.body));
    res.status(201).json({ success: true, data: coupon });
  }

  static async deactivateCoupon(req: Request, res: Response) {
    res.json({ success: true, data: await CouponService.deactivate(req.params.couponId) });
  }
}
