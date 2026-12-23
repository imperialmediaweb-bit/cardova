import { create } from 'zustand';
import { persist } from 'zustand/middleware';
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
  accessToken: string | null;
  setAuth: (user: User, accessToken: string) => void;
  setToken: (accessToken: string) => void;
  updateUser: (updates: Partial<User>) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      setAuth: (user, accessToken) => set({ user, accessToken }),
      setToken: (accessToken) => set({ accessToken }),
      updateUser: (updates) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...updates } : null,
        })),
      logout: () => set({ user: null, accessToken: null }),
    }),
    {
      name: 'cardova-auth',
      partialize: (state) => ({ accessToken: state.accessToken }),
    },
  ),
);
