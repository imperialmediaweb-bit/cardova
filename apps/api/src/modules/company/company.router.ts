import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authMiddleware } from '../../middleware/auth';
import { imageUpload } from '../../middleware/imageUpload';
import { CompanyController as c } from './company.controller';

const joinLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: { success: false, message: 'Too many attempts. Please try again later.' },
});

/** Invitations send email, so each account gets a sensible hourly amount. */
const inviteLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 60,
  keyGenerator: (req) => req.user!.userId,
  message: { success: false, message: 'Too many invitations. Please try again in an hour.' },
});

const router = Router();

// Join links are opened before the person has an account.
router.get('/join/:token', joinLimit, asyncHandler(c.previewJoin));
router.delete('/join/:token', joinLimit, asyncHandler(c.declineJoin));
router.post('/join/:token/register', joinLimit, asyncHandler(c.registerAndJoin));

router.use(asyncHandler(authMiddleware));
router.post('/join/:token', joinLimit, asyncHandler(c.join));

router.get('/', asyncHandler(c.get));
router.post('/', asyncHandler(c.create));
router.put('/', asyncHandler(c.update));
router.delete('/', asyncHandler(c.remove));
router.post('/leave', asyncHandler(c.leave));
router.post('/logo', imageUpload.single('logo'), asyncHandler(c.uploadLogo));
router.delete('/logo', asyncHandler(c.removeLogo));

router.get('/members', asyncHandler(c.listMembers));
router.put('/members/:memberId', asyncHandler(c.updateMember));
router.delete('/members/:memberId', asyncHandler(c.removeMember));

router.get('/invites', asyncHandler(c.listInvites));
router.post('/invites', inviteLimit, asyncHandler(c.createInvite));
router.post('/invites/:inviteId/resend', inviteLimit, asyncHandler(c.resendInvite));
router.delete('/invites/:inviteId', asyncHandler(c.cancelInvite));

router.get('/my-invites', asyncHandler(c.listMyInvites));
router.post('/my-invites/:inviteId/accept', asyncHandler(c.acceptMyInvite));
router.delete('/my-invites/:inviteId', asyncHandler(c.declineMyInvite));

router.get('/cards', asyncHandler(c.listCards));
router.post('/cards', asyncHandler(c.createCard));
router.put('/cards/:cardId/assign', asyncHandler(c.assignCard));
router.post('/cards/:cardId/adopt', asyncHandler(c.adoptCard));

router.get('/structure', asyncHandler(c.getStructure));
router.post('/departments', asyncHandler(c.createDepartment));
router.put('/departments/:id', asyncHandler(c.renameDepartment));
router.delete('/departments/:id', asyncHandler(c.deleteDepartment));
router.post('/locations', asyncHandler(c.createLocation));
router.put('/locations/:id', asyncHandler(c.updateLocation));
router.delete('/locations/:id', asyncHandler(c.deleteLocation));

router.get('/analytics', asyncHandler(c.getAnalytics));
router.get('/leads', asyncHandler(c.listLeads));
router.get('/leads/export', asyncHandler(c.exportLeads));
router.put('/leads/:leadId', asyncHandler(c.setLeadRead));
router.delete('/leads/:leadId', asyncHandler(c.deleteLead));

export { router as companyRouter };
