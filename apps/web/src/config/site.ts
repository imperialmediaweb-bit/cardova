/** Hostname that serves public cards, e.g. cardova.net/jane. Override with VITE_PUBLIC_HOST. */
export const PUBLIC_HOST = (import.meta.env.VITE_PUBLIC_HOST || 'cardova.net').toLowerCase();

export type CardLinkSource = 'qr' | 'nfc' | 'email';

/** Public URL of a card. `source` tags the visit so Analytics can tell channels apart. */
export function publicCardUrl(username: string, source?: CardLinkSource): string {
  const url = `https://${PUBLIC_HOST}/${username}`;
  return source ? `${url}?src=${source}` : url;
}
