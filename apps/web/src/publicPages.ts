import { lazyPage } from './lib/lazyPage';

/** Pages everyone can open. The server renders them too, for search engines and a fast start. */
export const Landing = lazyPage('src/pages/Landing.tsx', () => import('./pages/Landing'));
export const Login = lazyPage('src/pages/Login.tsx', () => import('./pages/Login'));
export const Register = lazyPage('src/pages/Register.tsx', () => import('./pages/Register'));
export const Terms = lazyPage('src/pages/Terms.tsx', () => import('./pages/Terms'));
export const Privacy = lazyPage('src/pages/Privacy.tsx', () => import('./pages/Privacy'));
export const Directory = lazyPage('src/pages/Directory.tsx', () => import('./pages/Directory'));
export const PublicCard = lazyPage('src/pages/PublicCard.tsx', () => import('./pages/PublicCard'));

const BY_PATH: Record<string, { file: string; preload: () => Promise<void> }> = {
  '/': Landing,
  '/login': Login,
  '/register': Register,
  '/terms': Terms,
  '/privacy': Privacy,
  '/directory': Directory,
};

/** The page at an address; any other single name is a card. */
export const pageAt = (path: string, customDomain: boolean) =>
  customDomain ? PublicCard : (BY_PATH[path.replace(/\/+$/, '') || '/'] ?? PublicCard);
