import { isDeepStrictEqual } from 'node:util';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { applyCardLimit } from '../plans/cardLimit';
import { hasFeature } from '../plans/features';
import { CardAccess, findAccessibleCard, listAccessibleCards, serializeCard } from './cardAccess';
import { createCardInPlan, generateUniqueUsername, withUserCardLock } from './cardSlots';
import { UpdateCardInput } from './card.schema';
import { fillBusinessHours, findBadSocialLink } from './cardContent';
import { isValidDomain, normalizeDomain } from './domain.service';
import { dispatchCardWebhook } from '../../utils/webhooks';

const PREMIUM_THEMES = ['neon', 'sunset', 'ocean'];

/** Themes that need the premium_themes feature. */
export const isPremiumTheme = (theme: string) => PREMIUM_THEMES.includes(theme);

/** Right needed to change a field; anything not listed is card content ("edit"). */
const FIELD_ACCESS: Partial<Record<keyof UpdateCardInput, keyof CardAccess>> = {
  username: 'manage',
  customDomain: 'manage',
  webhookUrl: 'manage',
  webhookEvents: 'manage',
  theme: 'design',
  isPublished: 'publish',
};

/** Refuses the update when it changes a field the person has no right to. */
function assertMayChange(card: ReturnType<typeof serializeCard>, data: UpdateCardInput) {
  for (const [field, value] of Object.entries(data)) {
    const need = FIELD_ACCESS[field as keyof UpdateCardInput] ?? 'edit';
    if (value === undefined || card.access[need]) continue;
    const current = card[field as keyof UpdateCardInput];
    if (!isDeepStrictEqual(value || null, current || null)) {
      throw new AppError(
        `Your company has not given you permission to change this (${field})`,
        403,
      );
    }
  }
}

export class CardService {
  /**
   * The user's own cards and the company cards assigned to them, creating a
   * default one on first access so the dashboard is never empty.
   */
  static async listCards(userId: string) {
    const cards = await listAccessibleCards(userId);
    if (cards.length > 0) return cards.map(serializeCard);

    await withUserCardLock(userId, async (tx) => {
      if (await tx.card.findFirst({ where: { userId, companyId: null } })) return;
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new AppError('User not found', 404);

      const username = await generateUniqueUsername(user.name, tx);
      await tx.card.create({ data: { userId, username, displayName: user.name } });
      // The default card is given even when company cards already fill the plan.
      await applyCardLimit(userId, tx);
    });
    return (await listAccessibleCards(userId)).map(serializeCard);
  }

  /** Card slots of the user's plan in use, company cards included. */
  static async countSlots(userId: string) {
    return prisma.card.count({ where: { userId } });
  }

  /**
   * Returns one card. When cardId is omitted the user's first card is returned
   * (creating it if the account has none yet).
   */
  static async getCard(userId: string, cardId?: string, need?: keyof CardAccess) {
    if (!cardId) return (await CardService.listCards(userId))[0];
    return serializeCard(await findAccessibleCard(userId, cardId, need));
  }

  /** Creates an additional card, enforcing the plan's card limit. */
  static async createCard(userId: string, displayName?: string) {
    const card = await withUserCardLock(userId, (tx) => createCardInPlan(tx, userId, displayName));
    return CardService.getCard(userId, card.id);
  }

  static async updateCard(userId: string, cardId: string, data: UpdateCardInput) {
    const card = await findAccessibleCard(userId, cardId);
    assertMayChange(serializeCard(card), data);

    const badLink = data.socialLinks && findBadSocialLink(data.socialLinks, card.socialLinks);
    if (badLink) throw new AppError(`${badLink.problem} (${badLink.network})`, 400);

    const companyTheme = card.companyRecord?.cardTheme;
    if (companyTheme && data.theme && data.theme !== card.theme) {
      throw new AppError('Your company sets the theme for all its cards', 409);
    }

    if (data.theme && isPremiumTheme(data.theme) && !hasFeature(card.user.plan, 'premium_themes')) {
      throw new AppError('Your plan does not include this theme', 403);
    }

    // Employees do not see the webhook settings, so what they send back is not a change.
    if (!card.access.manage) {
      delete data.webhookUrl;
      delete data.webhookEvents;
    }

    if (data.username && data.username !== card.username) {
      const existing = await prisma.card.findUnique({ where: { username: data.username } });
      if (existing) throw new AppError('Username already taken', 409);
    }

    // A changed custom domain must be re-verified before it serves the card.
    let customDomain: string | null | undefined;
    if (data.customDomain !== undefined) {
      customDomain = data.customDomain ? normalizeDomain(data.customDomain) : null;
      if (customDomain && !isValidDomain(customDomain)) {
        throw new AppError(
          'That does not look like a valid domain name (e.g. cards.yourbusiness.com)',
          400,
        );
      }
    }
    const domainChanged = customDomain !== undefined && customDomain !== card.customDomain;

    const updated = await prisma.card.update({
      where: { id: card.id },
      data: {
        ...(data.username !== undefined && { username: data.username }),
        ...(data.displayName !== undefined && { displayName: data.displayName }),
        ...(data.title !== undefined && { title: data.title }),
        ...(data.company !== undefined && { company: data.company }),
        ...(data.location !== undefined && { location: data.location }),
        ...(data.bio !== undefined && { bio: data.bio }),
        ...(data.theme !== undefined && { theme: data.theme }),
        ...(data.isPublished !== undefined && { isPublished: data.isPublished }),
        ...(data.socialLinks !== undefined && { socialLinks: data.socialLinks }),
        ...(data.cardType !== undefined && { cardType: data.cardType }),
        ...(data.services !== undefined && { services: data.services }),
        ...(data.customLinks !== undefined && { customLinks: data.customLinks }),
        ...(data.businessHours !== undefined && {
          businessHours: fillBusinessHours(data.businessHours),
        }),
        ...(data.gallery !== undefined && { gallery: data.gallery }),
        ...(data.webhookUrl !== undefined && { webhookUrl: data.webhookUrl || null }),
        ...(data.webhookEvents !== undefined && { webhookEvents: data.webhookEvents }),
        ...(data.leadFormEnabled !== undefined && { leadFormEnabled: data.leadFormEnabled }),
        ...(customDomain !== undefined && { customDomain }),
        ...(domainChanged && { domainVerified: false }),
      },
    });

    dispatchCardWebhook(updated, 'card.updated', {
      cardId: updated.id,
      cardUsername: updated.username,
      updatedAt: updated.updatedAt.toISOString(),
    });
    return CardService.getCard(userId, updated.id);
  }

  /** Deletes a card. The account's last personal card cannot be removed. */
  static async deleteCard(userId: string, cardId: string) {
    const target = await findAccessibleCard(userId, cardId, 'manage');
    // Company cards sit in the owner's account, whoever deletes them.
    return withUserCardLock(target.userId, async (tx) => {
      const card = await tx.card.findUnique({ where: { id: cardId } });
      if (!card) throw new AppError('Card not found', 404);

      if (!card.companyId) {
        const count = await tx.card.count({ where: { userId, companyId: null } });
        if (count <= 1) {
          throw new AppError('You must keep at least one card.', 400);
        }
      }

      await tx.card.delete({ where: { id: card.id } });
      // A hidden card may now fit in the plan.
      await applyCardLimit(card.userId, tx);
      return { message: 'Card deleted' };
    });
  }

  static async updateAvatarUrl(userId: string, cardId: string, avatarUrl: string) {
    const card = await findAccessibleCard(userId, cardId, 'edit');
    await prisma.card.update({ where: { id: card.id }, data: { avatarUrl } });
    return { avatarUrl };
  }
}
