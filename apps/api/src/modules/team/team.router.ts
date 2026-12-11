import { Router } from 'express';
import { TeamController } from './team.controller';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authMiddleware } from '../../middleware/auth';

const router = Router();
router.use(asyncHandler(authMiddleware));

router.get('/', asyncHandler(TeamController.getTeam));
router.post('/', asyncHandler(TeamController.createTeam));
router.put('/', asyncHandler(TeamController.updateTeam));
router.delete('/', asyncHandler(TeamController.deleteTeam));
router.post('/invite', asyncHandler(TeamController.inviteMember));
router.delete('/members/:memberId', asyncHandler(TeamController.removeMember));
router.get('/invites', asyncHandler(TeamController.listInvites));
router.post('/invites/:inviteId/accept', asyncHandler(TeamController.acceptInvite));
router.delete('/invites/:inviteId', asyncHandler(TeamController.declineInvite));
router.post('/leave', asyncHandler(TeamController.leaveTeam));

export { router as teamRouter };
