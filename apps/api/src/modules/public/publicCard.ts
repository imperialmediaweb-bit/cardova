import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { onlineCardWhere } from '../card/online';
import { hasFeature } from '../plans/features';

const publicInclude = {
  user: { select: { name: true, plan: { select: { features: true } } } },
  companyRecord: true,
} satisfies Prisma.CardInclude;

type PublicCard = Prisma.CardGetPayload<{ include: typeof publicInclude }>;

/** What visitors may see of a card. */
export function serializePublicCard(card: PublicCard) {
  // Company branding lasts as long as the owner's plan includes the workspace.
  const company = hasFeature(card.user.plan, 'teams') ? card.companyRecord : null;
  const branding = company?.applyBranding ? company : null;
  return {
    username: card.username,
    displayName: card.displayName,
    title: card.title,
    company: branding?.name ?? card.company,
    location: card.location,
    bio: card.bio,
    avatarUrl: card.avatarUrl,
    theme: company?.cardTheme ?? card.theme,
    branding: branding && {
      name: branding.name,
      website: branding.website,
      logoUrl: branding.logoUrl,
      color: branding.primaryColor,
    },
    socialLinks: card.socialLinks,
    showBadge: !hasFeature(card.user.plan, 'no_badge'),
    cardType: card.cardType,
    services: card.services,
    customLinks: card.customLinks,
    businessHours: card.businessHours,
    gallery: card.gallery,
    leadFormEnabled: card.leadFormEnabled,
    // Stop advertising it if the plan lapsed.
    customDomain:
      card.domainVerified && hasFeature(card.user.plan, 'custom_domain') ? card.customDomain : null,
  };
}

export const findOnlineCard = (username: string) =>
  prisma.card.findFirst({ where: { ...onlineCardWhere, username }, include: publicInclude });

/** The card shown on a customer's own verified domain. */
export function findCardByDomain(hostname: string) {
  const host = hostname
    .toLowerCase()
    .replace(/^www\./, '')
    .split(':')[0];
  if (!host) return null;
  return prisma.card.findFirst({
    where: {
      domainVerified: true,
      ...onlineCardWhere,
      // A lapsed plan stops serving the card on its domain.
      user: { plan: { features: { has: 'custom_domain' } } },
      OR: [{ customDomain: host }, { customDomain: `www.${host}` }],
    },
    include: publicInclude,
  });
}
