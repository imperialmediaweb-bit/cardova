import type { Request, Response } from 'express';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { onlineCardWhere } from './modules/card/online';
import { findCardByDomain, findOnlineCard } from './modules/public/publicCard';

/** Pages of the web app, as in apps/web/src/App.tsx. Cards live at /<username>. */
const PAGES = new Set([
  '/',
  '/login',
  '/register',
  '/verify-email',
  '/cancel-email-change',
  '/forgot-password',
  '/reset-password',
  '/terms',
  '/privacy',
  '/dashboard',
  '/settings',
  '/billing',
  '/leads',
  '/company',
  '/team',
  '/admin',
  '/directory',
]);
const PAGE_PATTERNS = [/^\/company\/cards\/[^/]+$/, /^\/join\/[^/]+$/];

/** Pages worth finding in a search engine; the rest need an account or a personal link. */
const PUBLIC_PAGES = ['/', '/directory', '/register', '/login', '/terms', '/privacy'];

/** Search engines read at most this many addresses from one sitemap. */
const SITEMAP_LIMIT = 50000;

const normalize = (path: string) => path.replace(/\/+$/, '') || '/';

/** Shown to everyone, and worth finding in a search engine. */
export const isPublicPage = (path: string) => PUBLIC_PAGES.includes(normalize(path));

/**
 * What an address leads to: a page of the app, a card, or nothing (404). A customer's own domain
 * shows their card at every address.
 */
export async function findPage(path: string, customDomain: string | null) {
  const page = normalize(path);
  if (!customDomain && (PAGES.has(page) || PAGE_PATTERNS.some((pattern) => pattern.test(page)))) {
    return { status: 200, card: null };
  }
  const username = /^\/([^/]+)$/.exec(page)?.[1];
  const card = customDomain
    ? await findCardByDomain(customDomain)
    : username
      ? await findOnlineCard(username)
      : null;
  return { status: card ? 200 : 404, card };
}

const siteUrl = () => env.CLIENT_URL.replace(/\/+$/, '');

export async function sitemap(_req: Request, res: Response) {
  const cards = await prisma.card.findMany({
    where: onlineCardWhere,
    orderBy: { createdAt: 'desc' },
    take: SITEMAP_LIMIT - PUBLIC_PAGES.length,
    select: { username: true, updatedAt: true },
  });
  const urls = [
    ...PUBLIC_PAGES.map((page) => `  <url><loc>${siteUrl()}${page}</loc></url>`),
    ...cards.map(
      ({ username, updatedAt }) =>
        `  <url><loc>${siteUrl()}/${username}</loc><lastmod>${updatedAt.toISOString()}</lastmod></url>`,
    ),
  ];
  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`,
  );
}

export function robots(_req: Request, res: Response) {
  res
    .type('text/plain')
    .send(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${siteUrl()}/sitemap.xml\n`);
}
