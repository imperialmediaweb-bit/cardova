import { Request, Response } from 'express';
import { z } from 'zod';
import { CardService } from './card.service';
import { DomainService } from './domain.service';
import { updateCardSchema } from './card.schema';
import { storeImage } from '../../utils/imageStorage';
import { generateQR } from '../../utils/qr';
import { buildVCard } from '../../utils/vcf';

const createCardSchema = z.object({
  displayName: z.string().max(100).optional(),
});

export class CardController {
  /** GET /api/card — the user's cards and the company cards assigned to them. */
  static async listCards(req: Request, res: Response) {
    const { userId } = req.user!;
    const cards = await CardService.listCards(userId);
    const slotsUsed = await CardService.countSlots(userId);
    res.json({ success: true, data: cards, slotsUsed });
  }

  /** POST /api/card — create an additional card. */
  static async createCard(req: Request, res: Response) {
    const data = createCardSchema.parse(req.body ?? {});
    const card = await CardService.createCard(req.user!.userId, data.displayName);
    res.status(201).json({ success: true, data: card });
  }

  /** GET /api/card/:cardId */
  static async getCard(req: Request, res: Response) {
    const card = await CardService.getCard(req.user!.userId, req.params.cardId);
    res.json({ success: true, data: card });
  }

  /** PUT /api/card/:cardId */
  static async updateCard(req: Request, res: Response) {
    const data = updateCardSchema.parse(req.body);
    const card = await CardService.updateCard(req.user!.userId, req.params.cardId, data);
    res.json({ success: true, data: card });
  }

  /** DELETE /api/card/:cardId */
  static async deleteCard(req: Request, res: Response) {
    const result = await CardService.deleteCard(req.user!.userId, req.params.cardId);
    res.json({ success: true, data: result });
  }

  static async uploadAvatar(req: Request, res: Response) {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const { cardId } = req.params;
    // Check access before writing anything to storage.
    await CardService.getCard(req.user!.userId, cardId, 'edit');

    const avatarUrl = await storeImage(req.file, {
      folder: 'avatars',
      filename: cardId,
      cloudinary: {
        transformation: [{ width: 400, height: 400, crop: 'fill', gravity: 'face' }],
        public_id: `avatar-${cardId}`,
        overwrite: true,
      },
      failureMessage: 'Failed to save avatar file',
    });

    const result = await CardService.updateAvatarUrl(req.user!.userId, cardId, avatarUrl);
    res.json({ success: true, data: result });
  }

  static async uploadGalleryImage(req: Request, res: Response) {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const { cardId } = req.params;
    await CardService.getCard(req.user!.userId, cardId, 'edit');

    const uploadedAt = Date.now();
    const imageUrl = await storeImage(req.file, {
      folder: 'gallery',
      filename: `${cardId}-${uploadedAt}`,
      cloudinary: {
        transformation: [{ width: 800, height: 800, crop: 'limit', quality: 'auto' }],
        public_id: `gallery-${cardId}-${uploadedAt}`,
      },
      failureMessage: 'Failed to save gallery image',
    });

    res.json({ success: true, data: { url: imageUrl } });
  }

  static async getQR(req: Request, res: Response) {
    const card = await CardService.getCard(req.user!.userId, req.params.cardId);
    const qrBuffer = await generateQR(card.username);
    res.set('Content-Type', 'image/png');
    res.set('Content-Disposition', `inline; filename="${card.username}-qr.png"`);
    res.send(qrBuffer);
  }

  static async verifyDomain(req: Request, res: Response) {
    const result = await DomainService.verify(req.user!.userId, req.params.cardId);
    res.json({ success: true, data: result });
  }

  static async getVCF(req: Request, res: Response) {
    const card = await CardService.getCard(req.user!.userId, req.params.cardId);
    const vcf = buildVCard({
      displayName: card.displayName,
      title: card.title || undefined,
      company: card.company || undefined,
      location: card.location || undefined,
      bio: card.bio || undefined,
      avatarUrl: card.avatarUrl,
      socialLinks: (card.socialLinks as Record<string, string>) || {},
    });
    res.set('Content-Type', 'text/vcard');
    res.set('Content-Disposition', `attachment; filename="${card.username}.vcf"`);
    res.send(vcf);
  }
}
