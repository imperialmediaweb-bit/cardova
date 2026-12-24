import { create } from 'zustand';
import type { Feature } from '../lib/plan';

export interface User {
  id: string;
  email: string;
  /** New address still waiting to be confirmed. */
  pendingEmail: string | null;
  name: string;
  role: string;
  aiCreditsUsed: number;
  createdAt: string;
  plan: {
    id: string;
    name: string;
    /** Null means unlimited. */
    cardLimit: number | null;
    features: Feature[];
  };
}

interface AuthState {
  user: User | null;
  /** A session seems to exist; the server decides. The session itself is in httpOnly cookies. */
  signedIn: boolean;
  setAuth: (user: User) => void;
  updateUser: (updates: Partial<User>) => void;
  logout: () => void;
}

/** Where the session was kept before it moved to cookies. */
const OLD_STORAGE_KEY = 'cardova-auth';

/** Set next to the session cookies. Sent back as a header to prove the request is ours. */
export function csrfToken(): string | undefined {
  if (typeof document === 'undefined') return undefined;
  return /(?:^|;\s*)csrfToken=([^;]+)/.exec(document.cookie)?.[1];
}

function hasSession(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    // People signed in before the change still have a refresh cookie: keep them signed in.
    const old = localStorage.getItem(OLD_STORAGE_KEY)?.includes('"accessToken":"');
    localStorage.removeItem(OLD_STORAGE_KEY);
    if (old) return true;
  } catch {
    // Storage is blocked: there is nothing old to carry over.
  }
  return !!csrfToken();
}

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  signedIn: hasSession(),
  setAuth: (user) => set({ user, signedIn: true }),
  updateUser: (updates) =>
    set((state) => ({ user: state.user ? { ...state.user, ...updates } : null })),
  logout: () => {
    document.cookie = 'csrfToken=; path=/; max-age=0';
    set({ user: null, signedIn: false });
  },
}));
