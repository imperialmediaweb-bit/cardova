import { Request, Response } from 'express';
import { z } from 'zod';
import type { Card, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { onlineCardWhere } from '../card/online';
import { dispatchCardWebhook } from '../../utils/webhooks';
import { findCardByDomain, findOnlineCard, serializePublicCard } from './publicCard';

/** Known traffic sources; anything else is recorded as "direct". */
const VIEW_SOURCES = ['direct', 'qr', 'nfc', 'email', 'domain'] as const;
type ViewSource = (typeof VIEW_SOURCES)[number];

export const CLICK_TYPES = [
  'twitter',
  'linkedin',
  'github',
  'instagram',
  'website',
  'email',
  'phone',
  'custom_link',
  'contact',
  'vcard',
  'share',
] as const;

const clickSchema = z.object({
  type: z.enum(CLICK_TYPES),
  target: z.string().max(300).optional().default(''),
});

function referrerDomain(req: Request): string {
  const referrer = (req.headers.referer || req.headers.referrer || '') as string;
  if (!referrer) return '';
  try {
    return new URL(referrer).hostname;
  } catch {
    return 'unknown';
  }
}

function recordView(req: Request, card: Card, forcedSource?: ViewSource) {
  const raw = typeof req.query.src === 'string' ? req.query.src.toLowerCase() : '';
  const source: ViewSource =
    forcedSource ??
    ((VIEW_SOURCES as readonly string[]).includes(raw) ? (raw as ViewSource) : 'direct');

  // Fire and forget — never slow down or fail the public page for analytics.
  const referrer = referrerDomain(req);
  prisma.cardView
    .create({ data: { cardId: card.id, referrer, source } })
    .then((view) =>
      dispatchCardWebhook(card, 'view.created', {
        cardUsername: card.username,
        source,
        referrer,
        viewedAt: view.viewedAt.toISOString(),
      }),
    )
    .catch((err) => console.error('Failed to record card view:', err.message));
}

export class PublicController {
  static async getCard(req: Request, res: Response) {
    const card = await findOnlineCard(req.params.username);
    if (!card) throw new AppError('Card not found', 404);

    recordView(req, card);
    res.json({ success: true, data: serializePublicCard(card) });
  }

  /** Resolves a card by its verified custom domain (used when the app is opened on that host). */
  static async getCardByDomain(req: Request, res: Response) {
    const card = await findCardByDomain(String(req.params.host || ''));
    if (!card) throw new AppError('Card not found', 404);

    recordView(req, card, 'domain');
    res.json({ success: true, data: serializePublicCard(card) });
  }

  /** Records a click on one of the card's links/buttons. */
  static async trackClick(req: Request, res: Response) {
    const { username } = req.params;
    const parsed = clickSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError('Invalid click payload', 400);

    const card = await prisma.card.findFirst({
      where: { ...onlineCardWhere, username },
      select: { id: true },
    });
    if (!card) throw new AppError('Card not found', 404);

    const data: Prisma.CardClickUncheckedCreateInput = {
      cardId: card.id,
      linkType: parsed.data.type,
      target: parsed.data.target.slice(0, 300),
    };
    await prisma.cardClick.create({ data });

    res.status(204).end();
  }
}
