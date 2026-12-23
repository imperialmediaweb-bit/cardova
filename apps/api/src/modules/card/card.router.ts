import { Router } from 'express';
import { CardController } from './card.controller';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authMiddleware } from '../../middleware/auth';
import { imageUpload } from '../../middleware/imageUpload';

const router = Router();

router.use(asyncHandler(authMiddleware));

// Collection routes
router.get('/', asyncHandler(CardController.listCards));
router.post('/', asyncHandler(CardController.createCard));

// Per-card routes
router.get('/:cardId', asyncHandler(CardController.getCard));
router.put('/:cardId', asyncHandler(CardController.updateCard));
router.delete('/:cardId', asyncHandler(CardController.deleteCard));
router.post(
  '/:cardId/upload-avatar',
  imageUpload.single('avatar'),
  asyncHandler(CardController.uploadAvatar),
);
router.post(
  '/:cardId/upload-gallery',
  imageUpload.single('image'),
  asyncHandler(CardController.uploadGalleryImage),
);
router.get('/:cardId/qr', asyncHandler(CardController.getQR));
router.get('/:cardId/vcf', asyncHandler(CardController.getVCF));
router.post('/:cardId/verify-domain', asyncHandler(CardController.verifyDomain));

export { router as cardRouter };
