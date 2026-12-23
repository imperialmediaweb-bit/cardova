import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { CompanyActor, findActor } from '../company/actor';

/** What the signed-in person may do with one card. */
export interface CardAccess {
  /** Address, domain, webhooks, deletion: everything below included. */
  manage: boolean;
  edit: boolean;
  design: boolean;
  publish: boolean;
  analytics: boolean;
  leads: boolean;
}

const FULL_ACCESS: CardAccess = {
  manage: true,
  edit: true,
  design: true,
  publish: true,
  analytics: true,
  leads: true,
};

const cardInclude = {
  user: { select: { plan: true } },
  member: { select: { id: true, departmentId: true, locationId: true } },
  companyRecord: true,
} satisfies Prisma.CardInclude;

type AccessibleCard = Prisma.CardGetPayload<{ include: typeof cardInclude }> & {
  access: CardAccess;
};

type LoadedCard = Omit<AccessibleCard, 'access'>;

function inScope(actor: CompanyActor, card: LoadedCard): boolean {
  if (!actor.isScoped) return true;
  const { scope, departmentId, locationId } = actor.member;
  return scope === 'department'
    ? !!departmentId && card.member?.departmentId === departmentId
    : !!locationId && card.member?.locationId === locationId;
}

/** Null when the person must not even know the card exists. */
function accessTo(card: LoadedCard, userId: string, actor: CompanyActor | null): CardAccess | null {
  if (!card.companyId) return card.userId === userId ? FULL_ACCESS : null;
  if (!actor || actor.companyId !== card.companyId) return null;
  if (actor.isOwner) return FULL_ACCESS;
  if (!actor.isOpen) return null;

  const managed = actor.isManager && inScope(actor, card);
  if (managed && actor.canManage('manage_cards')) {
    return {
      ...FULL_ACCESS,
      analytics: actor.canManage('view_analytics'),
      leads: actor.canManage('manage_leads'),
    };
  }

  const own = card.memberId === actor.member.id;
  const analytics =
    (managed && actor.canManage('view_analytics')) ||
    (own && actor.canOnOwnCards('view_analytics'));
  const leads =
    (managed && actor.canManage('manage_leads')) || (own && actor.canOnOwnCards('manage_leads'));
  if (!own && !analytics && !leads) return null;
  return {
    manage: false,
    edit: own && actor.canOnOwnCards('edit_card'),
    design: own && actor.canOnOwnCards('change_design'),
    publish: own && actor.canOnOwnCards('publish_card'),
    analytics,
    leads,
  };
}

/** The person's own cards plus the company cards assigned to them, oldest first. */
export async function listAccessibleCards(userId: string): Promise<AccessibleCard[]> {
  const actor = await findActor(userId);
  const cards = await prisma.card.findMany({
    where: {
      OR: [{ userId, companyId: null }, ...(actor ? [{ memberId: actor.member.id }] : [])],
    },
    orderBy: { createdAt: 'asc' },
    include: cardInclude,
  });
  return cards.flatMap((card) => {
    const access = accessTo(card, userId, actor);
    return access ? [{ ...card, access }] : [];
  });
}

/**
 * Loads a card the person may use, defaulting to their first one. With `need`,
 * also checks that specific right.
 */
export async function findAccessibleCard(
  userId: string,
  cardId?: string,
  need?: keyof CardAccess,
): Promise<AccessibleCard> {
  let found: AccessibleCard | undefined;
  if (cardId) {
    const card = await prisma.card.findUnique({ where: { id: cardId }, include: cardInclude });
    const access = card && accessTo(card, userId, card.companyId ? await findActor(userId) : null);
    if (card && access) found = { ...card, access };
  } else {
    found = (await listAccessibleCards(userId))[0];
  }
  if (!found) throw new AppError('Card not found', 404);
  if (need && !found.access[need]) {
    throw new AppError('Your company has not given you permission to do this', 403);
  }
  return found;
}

/** The card as its editor receives it. Integration settings are only for those who manage it. */
export function serializeCard({
  user: _user,
  member: _member,
  companyRecord,
  ...card
}: AccessibleCard) {
  return {
    ...card,
    ...(!card.access.manage && { webhookUrl: null, webhookEvents: [] }),
    companyWorkspace: companyRecord && {
      id: companyRecord.id,
      name: companyRecord.name,
      logoUrl: companyRecord.applyBranding ? companyRecord.logoUrl : null,
      primaryColor: companyRecord.applyBranding ? companyRecord.primaryColor : null,
      cardTheme: companyRecord.cardTheme,
      applyBranding: companyRecord.applyBranding,
    },
  };
}
