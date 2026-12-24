import { startTransition } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import Root from './Root';
import { isAppHost } from './config/site';
import { pageAt } from './publicPages';
import { createQueryClient, type PageData } from './queryClient';
import './fonts.css';
import './index.css';

async function start() {
  const container = document.getElementById('root')!;
  const host = window.location.hostname;
  const customDomain = isAppHost(host) ? null : host;
  const pageData = document.getElementById('page-data')?.textContent;
  const app = (
    <Root
      queryClient={createQueryClient(pageData ? (JSON.parse(pageData) as PageData) : [])}
      router={(children) => <BrowserRouter>{children}</BrowserRouter>}
      customDomain={customDomain}
    />
  );
  if (!pageData) return ReactDOM.createRoot(container).render(app);

  // The server sent the finished page: load its code first, then make it interactive.
  await pageAt(window.location.pathname, !!customDomain).preload();
  // As a transition, the work is cut into short pieces and taps are answered in between.
  startTransition(() => {
    ReactDOM.hydrateRoot(container, app);
  });
}

start();
