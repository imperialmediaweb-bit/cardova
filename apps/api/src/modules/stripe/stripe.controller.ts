import { Request, Response } from 'express';
import { z } from 'zod';
import { StripeService } from './stripe.service';

const planChoiceSchema = z.object({
  planId: z.string().min(1).max(60),
  interval: z.enum(['month', 'year']),
});

export class StripeController {
  static async createCheckout(req: Request, res: Response) {
    const { planId, interval } = planChoiceSchema.parse(req.body);
    const result = await StripeService.createCheckout(req.user!.userId, planId, interval);
    res.json({ success: true, data: result });
  }

  static async getSubscription(req: Request, res: Response) {
    const result = await StripeService.getSubscription(req.user!.userId);
    res.json({ success: true, data: result });
  }

  static async changePlan(req: Request, res: Response) {
    const { planId, interval } = planChoiceSchema.parse(req.body);
    const result = await StripeService.changePlan(req.user!.userId, planId, interval);
    res.json({ success: true, data: result });
  }

  static async cancel(req: Request, res: Response) {
    const result = await StripeService.setCancelAtPeriodEnd(req.user!.userId, true);
    res.json({ success: true, data: result });
  }

  static async resume(req: Request, res: Response) {
    const result = await StripeService.setCancelAtPeriodEnd(req.user!.userId, false);
    res.json({ success: true, data: result });
  }

  static async createPortal(req: Request, res: Response) {
    const result = await StripeService.createPortal(req.user!.userId);
    res.json({ success: true, data: result });
  }

  static async webhook(req: Request, res: Response) {
    const signature = req.headers['stripe-signature'] as string;
    if (!signature) {
      return res.status(400).json({ success: false, message: 'Missing stripe-signature header' });
    }

    await StripeService.handleWebhook(req.body as Buffer, signature);
    res.json({ received: true });
  }
}
