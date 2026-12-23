import { Router } from 'express';
import { AdminController } from './admin.controller';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authMiddleware } from '../../middleware/auth';
import { adminMiddleware } from '../../middleware/admin';

const router = Router();

router.use(asyncHandler(authMiddleware));
router.use(asyncHandler(adminMiddleware));

router.get('/stats', asyncHandler(AdminController.getDashboardStats));
router.get('/users', asyncHandler(AdminController.listUsers));
router.get('/users/:userId', asyncHandler(AdminController.getUser));
router.put('/users/:userId', asyncHandler(AdminController.updateUser));
router.delete('/users/:userId', asyncHandler(AdminController.deleteUser));
router.put('/users/:userId/subscription', asyncHandler(AdminController.setSubscriptionRenewal));

router.get('/companies', asyncHandler(AdminController.listCompanies));
router.get('/companies/:companyId', asyncHandler(AdminController.getCompany));
router.put('/companies/:companyId', asyncHandler(AdminController.updateCompany));
router.delete('/companies/:companyId', asyncHandler(AdminController.deleteCompany));
router.put(
  '/companies/:companyId/members/:memberId',
  asyncHandler(AdminController.setEmployeeActive),
);
router.delete(
  '/companies/:companyId/members/:memberId',
  asyncHandler(AdminController.removeEmployee),
);

router.get('/plans', asyncHandler(AdminController.listPlans));
router.post('/plans', asyncHandler(AdminController.createPlan));
router.put('/plans/:planId', asyncHandler(AdminController.updatePlan));

router.get('/coupons', asyncHandler(AdminController.listCoupons));
router.post('/coupons', asyncHandler(AdminController.createCoupon));
router.delete('/coupons/:couponId', asyncHandler(AdminController.deactivateCoupon));

export { router as adminRouter };
