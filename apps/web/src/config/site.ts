/** Hostname that serves public cards, e.g. cardova.net/jane. Override with VITE_PUBLIC_HOST. */
export const PUBLIC_HOST = (import.meta.env.VITE_PUBLIC_HOST || 'cardova.net').toLowerCase();

export const SITE_URL = `https://${PUBLIC_HOST}`;

/**
 * Hosts the app itself lives on. Any other hostname is a customer's verified
 * custom domain (CNAME → PUBLIC_HOST) and renders that customer's card only.
 */
export function isAppHost(host: string): boolean {
  const h = host.toLowerCase();
  if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return true;
  if (h === PUBLIC_HOST || h.endsWith(`.${PUBLIC_HOST}`)) return true;
  if (h.endsWith('.railway.app')) return true;
  const extra =
    (import.meta.env.VITE_APP_HOSTS as string | undefined)
      ?.split(',')
      .map((s) => s.trim().toLowerCase()) ?? [];
  return extra.includes(h);
}

export type CardLinkSource = 'qr' | 'nfc' | 'email';

/** Public URL of a card. `source` tags the visit so Analytics can tell channels apart. */
export function publicCardUrl(username: string, source?: CardLinkSource): string {
  const url = `https://${PUBLIC_HOST}/${username}`;
  return source ? `${url}?src=${source}` : url;
}

const API_URL = import.meta.env.VITE_API_URL || '';

/** Absolute URL of an uploaded image; files stored by the API come back as relative paths. */
export function assetUrl(url: string): string {
  return url.startsWith('http') ? url : `${API_URL}${url}`;
}

/** Address other websites can use for an uploaded image. */
export function absoluteAssetUrl(url: string): string {
  const asset = assetUrl(url);
  return asset.startsWith('http') ? asset : `${SITE_URL}${asset}`;
}
