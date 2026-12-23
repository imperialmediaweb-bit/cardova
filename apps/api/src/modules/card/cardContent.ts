import type { UpdateCardInput } from './card.schema';

type SocialLinks = NonNullable<UpdateCardInput['socialLinks']>;
type BusinessHours = NonNullable<UpdateCardInput['businessHours']>;

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
const PHONE = /^[+(]?\d[\d\s()./-]{2,}(?:(?:ext\.?|x)\s?\d+)?$/i;

/** A web address, with or without https:// in front; the card adds it when missing. */
function isWebAddress(value: string): boolean {
  if (/\s/.test(value)) return false;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return url.hostname.includes('.') && !url.username && !url.password;
  } catch {
    return false;
  }
}

/** What is wrong with a social link, or null when it is fine or empty. */
export function socialLinkProblem(network: string, raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (network === 'email') return EMAIL.test(value) ? null : 'Enter a valid email address';
  if (network === 'phone') return PHONE.test(value) ? null : 'Enter a valid phone number';
  return isWebAddress(value) ? null : 'Enter a web address that starts with https://';
}

/** Checks only the links being changed, so an old card can still be saved. */
export function findBadSocialLink(links: SocialLinks, stored: unknown) {
  const before = (stored ?? {}) as Record<string, string | undefined>;
  for (const [network, value] of Object.entries(links)) {
    if (!value || value === before[network]) continue;
    const problem = socialLinkProblem(network, value);
    if (problem) return { network, problem };
  }
  return null;
}

/** Days that are open always have hours, so the card never shows an empty line. */
export const fillBusinessHours = (hours: BusinessHours): BusinessHours =>
  hours.map((day) =>
    day.closed ? day : { ...day, open: day.open || '09:00', close: day.close || '18:00' },
  );
