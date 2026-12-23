import type { Request, Response } from 'express';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { onlineCardWhere } from './modules/card/online';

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

/** 200 for a page that exists, 404 for an address that leads nowhere. */
export async function pageStatus(path: string, host: string): Promise<200 | 404> {
  const page = path.replace(/\/+$/, '') || '/';
  if (PAGES.has(page) || PAGE_PATTERNS.some((pattern) => pattern.test(page))) return 200;
  const username = /^\/([^/]+)$/.exec(page)?.[1];
  const domain = host.toLowerCase().replace(/^www\./, '');
  const [cards, domains] = await Promise.all([
    username ? prisma.card.count({ where: { ...onlineCardWhere, username } }) : 0,
    // A customer's own domain shows their card at every address.
    prisma.card.count({
      where: { domainVerified: true, customDomain: { in: [domain, `www.${domain}`] } },
    }),
  ]);
  return cards + domains > 0 ? 200 : 404;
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
    .send(`User-agent: *\nDisallow: /api/\n\nSitemap: ${siteUrl()}/sitemap.xml\n`);
}
