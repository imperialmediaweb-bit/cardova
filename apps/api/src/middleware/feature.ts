import { Request, Response, NextFunction } from 'express';
import type { Feature } from '../modules/plans/features';
import { AppError } from './errorHandler';

/** Lets the request through only when the user's plan includes the feature. */
export const requireFeature =
  (feature: Feature) => (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user?.features.includes(feature)) {
      throw new AppError('Your plan does not include this. Upgrade to use it.', 403);
    }
    next();
  };
