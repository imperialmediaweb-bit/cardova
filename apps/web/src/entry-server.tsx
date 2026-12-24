export { isAppHost } from './config/site';
import { renderToString } from 'react-dom/server';
import type { HelmetServerState } from 'react-helmet-async';
import { StaticRouter } from 'react-router-dom';
import type { PublicCardData } from './api/public';
import { publicCardKey } from './api/publicCardKey';
import { DIRECTORY_START } from './api/directory';
import Root from './Root';
import { Login, pageAt, Register } from './publicPages';
import { createQueryClient, type PageData } from './queryClient';

export interface PageRequest {
  /** Path with its query string. */
  url: string;
  customDomain: string | null;
  card?: PublicCardData;
  plans?: unknown;
  directory?: unknown;
}

/** Renders a public page to HTML. The API calls this; see apps/api/src/pages. */
export async function render({ url, customDomain, card, plans, directory }: PageRequest) {
  const { pathname, searchParams } = new URL(url, 'http://localhost');
  const pageData: PageData = [];
  if (card) {
    const key = customDomain
      ? publicCardKey({ domain: customDomain })
      : publicCardKey({ username: card.username, src: searchParams.get('src') });
    pageData.push([key, card]);
  }
  if (plans) pageData.push([['plans'], plans]);
  if (directory) pageData.push([DIRECTORY_START, directory]);

  const page = pageAt(pathname, !!customDomain);
  await page.preload();
  const context: { helmet?: HelmetServerState } = {};
  const html = renderToString(
    <Root
      queryClient={createQueryClient(pageData)}
      router={(children) => <StaticRouter location={url}>{children}</StaticRouter>}
      customDomain={customDomain}
      helmetContext={context}
    />,
  );
  const { helmet } = context;
  const head = helmet
    ? [helmet.title, helmet.meta, helmet.link, helmet.script].map(String).filter(Boolean).join('\n')
    : '';
  // Browsers fill in saved passwords as soon as they see the form, and React would miss that on a
  // finished page. Sign-in pages send only their title and tags, and are built in the browser.
  const built = page !== Login && page !== Register;
  return { html: built ? html : null, head, pageData, file: page.file };
}
