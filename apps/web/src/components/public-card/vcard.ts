import type { PublicCardData } from '../../api/public';

/** Contact file phones and mail clients can import (vCard 3.0). */
export function buildVCard(card: PublicCardData): Blob {
  const { email, phone, website } = card.socialLinks ?? {};
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${card.displayName}`];
  if (card.title) lines.push(`TITLE:${card.title}`);
  if (card.company) lines.push(`ORG:${card.company}`);
  if (card.location) lines.push(`ADR;TYPE=WORK:;;${card.location};;;;`);
  if (card.bio) lines.push(`NOTE:${card.bio}`);
  if (email) lines.push(`EMAIL;TYPE=INTERNET:${email}`);
  if (phone) lines.push(`TEL;TYPE=CELL:${phone}`);
  if (website) lines.push(`URL:${website}`);
  lines.push('END:VCARD');
  return new Blob([lines.join('\r\n')], { type: 'text/vcard' });
}
