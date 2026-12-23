import { Router } from 'express';
import express from 'express';
import { StripeController } from './stripe.controller';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authMiddleware } from '../../middleware/auth';

const router = Router();

router.post(
  '/webhook',
  express.raw({ type: 'application/json' }),
  asyncHandler(StripeController.webhook),
);

router.use(asyncHandler(authMiddleware));
router.get('/subscription', asyncHandler(StripeController.getSubscription));
router.post('/checkout', asyncHandler(StripeController.createCheckout));
router.post('/change-plan', asyncHandler(StripeController.changePlan));
router.post('/cancel', asyncHandler(StripeController.cancel));
router.post('/resume', asyncHandler(StripeController.resume));
router.post('/portal', asyncHandler(StripeController.createPortal));

export { router as stripeRouter };
