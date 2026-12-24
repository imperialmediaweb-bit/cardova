import fs from 'fs';
import path from 'path';
import type { Request, Response } from 'express';
import { DirectoryService } from './modules/directory/directory.service';
import { PlanService } from './modules/plans/plan.service';
import { serializePublicCard } from './modules/public/publicCard';
import { findPage, isPublicPage } from './webPages';

/** apps/web/src/entry-server.tsx, compiled by `npm run build:web`. */
interface WebApp {
  isAppHost(host: string): boolean;
  render(page: {
    url: string;
    customDomain: string | null;
    card?: unknown;
    plans?: unknown;
    directory?: unknown;
  }): Promise<{ html: string | null; head: string; pageData: unknown[]; file: string }>;
}

type Manifest = Record<string, { file: string; css?: string[]; imports?: string[] }>;

/** Put in the page as text, where "<" could otherwise close the script early. */
const jsonForHtml = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

const LOBBY_FONTS = [
  '/fonts/barlow-semi-condensed-700-latin.woff2',
  '/fonts/albert-sans-latin.woff2',
];

/** Styles and scripts of a page, so the browser fetches them all at once. */
function pageAssets(manifest: Manifest, file: string): string {
  const styles = new Set<string>();
  const scripts = new Set<string>();
  const visit = (key: string) => {
    const chunk = manifest[key];
    if (!chunk || scripts.has(chunk.file)) return;
    scripts.add(chunk.file);
    chunk.imports?.forEach(visit);
    chunk.css?.forEach((name) => styles.add(name));
  };
  visit(file);
  // The lobby pages open with a headline in these fonts.
  const fonts = [...styles].some((name) => name.includes('/landing-')) ? LOBBY_FONTS : [];
  return [
    ...fonts.map(
      (href) => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`,
    ),
    ...[...styles].map((name) => `<link rel="stylesheet" crossorigin href="/${name}">`),
    ...[...scripts].map((name) => `<link rel="modulepreload" crossorigin href="/${name}">`),
  ].join('\n');
}

/**
 * Answers every address that is not a file or the API. Public pages and cards arrive complete,
 * with their own title and content; pages behind the login arrive as an empty shell.
 */
export function createPageHandler(webRoot: string) {
  const dist = path.join(webRoot, 'dist');
  const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  const manifest: Manifest = JSON.parse(
    fs.readFileSync(path.join(dist, '.vite/manifest.json'), 'utf8'),
  );
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const web: WebApp = require(path.join(webRoot, 'dist-server/entry-server.cjs'));

  return async (req: Request, res: Response) => {
    const customDomain = web.isAppHost(req.hostname) ? null : req.hostname;
    const { status, card } = await findPage(req.path, customDomain);
    res.status(status).set('Cache-Control', 'no-cache');
    if (!card && !isPublicPage(req.path)) {
      return res.set('X-Robots-Tag', 'noindex').send(template);
    }

    try {
      const { html, head, pageData, file } = await web.render({
        url: req.originalUrl,
        customDomain,
        card: card ? serializePublicCard(card) : undefined,
        plans: req.path === '/' && !card ? await PlanService.listActive() : undefined,
        directory:
          !card && req.path.startsWith('/directory') ? await DirectoryService.search() : undefined,
      });
      // Replacements are functions, because "$&" typed on a card has a meaning in plain strings.
      const body = template
        .replace(/<!--page-head-->[\s\S]*<!--\/page-head-->/, () =>
          [head, pageAssets(manifest, file)].join('\n'),
        )
        .replace('<div id="root"></div>', () =>
          html === null
            ? '<div id="root"></div>'
            : `<div id="root">${html}</div>\n<script id="page-data" type="application/json">${jsonForHtml(pageData)}</script>`,
        );
      return res.send(body);
    } catch (err) {
      // The browser can still build the page by itself.
      console.error(`The page ${req.path} could not be rendered:`, err);
      return res.send(template);
    }
  };
}
