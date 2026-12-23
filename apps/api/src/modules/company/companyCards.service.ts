import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { createCardInPlan, withUserCardLock } from '../card/cardSlots';
import { CompanyActor, requireManager } from './actor';

const cardSelect = {
  id: true,
  username: true,
  displayName: true,
  title: true,
  avatarUrl: true,
  isPublished: true,
  overLimit: true,
  createdAt: true,
  member: {
    select: {
      id: true,
      name: true,
      active: true,
      department: { select: { name: true } },
      location: { select: { name: true } },
    },
  },
} satisfies Prisma.CardSelect;

/** What a card starts with when it passes to someone else. The address and QR code stay. */
export const BLANK_CARD = {
  title: '',
  location: '',
  bio: '',
  avatarUrl: null,
  socialLinks: {},
  customLinks: [],
  gallery: [],
} satisfies Prisma.CardUncheckedUpdateInput;

export async function findMember(actor: CompanyActor, memberId: string) {
  const member = await prisma.companyMember.findFirst({
    where: { AND: [actor.memberWhere, { id: memberId }] },
  });
  if (!member) throw new AppError('Employee not found', 404);
  return member;
}

export class CompanyCardsService {
  static async list(userId: string) {
    const actor = await requireManager(userId);
    return prisma.card.findMany({
      where: actor.cardWhere,
      orderBy: { createdAt: 'asc' },
      select: cardSelect,
    });
  }

  private static load(id: string) {
    return prisma.card.findUniqueOrThrow({ where: { id }, select: cardSelect });
  }

  static async create(userId: string, displayName: string, memberId?: string | null) {
    const actor = await requireManager(userId, 'manage_cards');
    if (!memberId && actor.isScoped) {
      throw new AppError('Choose the employee this card is for', 400);
    }
    const member = memberId ? await findMember(actor, memberId) : null;
    const card = await withUserCardLock(actor.company.ownerId, (tx) =>
      createCardInPlan(tx, actor.company.ownerId, displayName, {
        companyId: actor.companyId,
        memberId: member?.id,
        title: member?.jobTitle ?? '',
        company: actor.company.name,
      }),
    );
    return CompanyCardsService.load(card.id);
  }

  /**
   * Gives a company card to an employee, or takes it back with a null memberId.
   * The card itself is reused, so replacing someone never needs another slot.
   */
  static async assign(userId: string, cardId: string, memberId: string | null, reset = false) {
    const actor = await requireManager(userId, 'manage_cards');
    const card = await prisma.card.findFirst({
      where: { AND: [actor.cardWhere, { id: cardId }] },
    });
    if (!card) throw new AppError('Card not found', 404);

    const member = memberId ? await findMember(actor, memberId) : null;
    await prisma.$transaction([
      prisma.card.update({
        where: { id: card.id },
        data: {
          memberId: member?.id ?? null,
          // Offline while it belongs to nobody, back online with its new owner.
          isPublished: !!member,
          ...(member &&
            reset && { ...BLANK_CARD, displayName: member.name, title: member.jobTitle }),
        },
      }),
      prisma.companyInvite.updateMany({ where: { cardId: card.id }, data: { cardId: null } }),
    ]);
    return CompanyCardsService.load(card.id);
  }

  /** Brings one of the owner's personal cards into the company. */
  static async adopt(userId: string, cardId: string) {
    const actor = await requireManager(userId, 'manage_cards');
    const card = await prisma.card.findFirst({ where: { id: cardId, userId, companyId: null } });
    if (!card || !actor.isOwner) throw new AppError('Card not found', 404);
    await prisma.card.update({
      where: { id: card.id },
      data: { companyId: actor.companyId, memberId: actor.member.id },
    });
    return CompanyCardsService.load(card.id);
  }
}
