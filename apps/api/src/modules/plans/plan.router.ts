import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { PlanService } from './plan.service';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: await PlanService.listActive() });
  }),
);

export { router as planRouter };
