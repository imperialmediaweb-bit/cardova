import type { PublicCardData } from '../../api/public';
import { absoluteAssetUrl, publicCardUrl } from '../../config/site';
import { externalUrl, socialLinkProblem } from '../card/cardDisplay';

const PROFILE_NETWORKS = ['website', 'linkedin', 'twitter', 'instagram', 'github'] as const;
const TIME = /^\d{2}:\d{2}$/;

/** What the card says, in the form search engines read (schema.org). Empty parts are left out. */
export function structuredData(card: PublicCardData): object {
  const links = card.socialLinks ?? {};
  const url = publicCardUrl(card.username);
  const common = {
    '@context': 'https://schema.org',
    '@id': url,
    url,
    name: card.displayName,
    description: card.bio || undefined,
    image: card.avatarUrl ? absoluteAssetUrl(card.avatarUrl) : undefined,
    address: card.location || undefined,
    sameAs: PROFILE_NETWORKS.flatMap((network) => {
      const value = links[network];
      return value && !socialLinkProblem(network, value) ? externalUrl(value) : [];
    }),
  };

  if (card.cardType !== 'business') {
    return {
      ...common,
      '@type': 'Person',
      jobTitle: card.title || undefined,
      worksFor: card.company ? { '@type': 'Organization', name: card.company } : undefined,
    };
  }

  const hours = (card.businessHours ?? []).filter(
    (hour) => hour.day && !hour.closed && TIME.test(hour.open) && TIME.test(hour.close),
  );
  const services = (card.services ?? []).filter((service) => service.name);
  return {
    ...common,
    '@type': 'LocalBusiness',
    name: card.company || card.displayName,
    telephone: links.phone || undefined,
    email: links.email || undefined,
    logo: card.branding?.logoUrl ? absoluteAssetUrl(card.branding.logoUrl) : undefined,
    openingHoursSpecification: hours.map((hour) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: hour.day,
      opens: hour.open,
      closes: hour.close,
    })),
    makesOffer: services.map((service) => ({
      '@type': 'Offer',
      // Prices are free text ("From $99"), so they go in the description.
      description: service.price || undefined,
      itemOffered: {
        '@type': 'Service',
        name: service.name,
        description: service.description || undefined,
      },
    })),
  };
}
