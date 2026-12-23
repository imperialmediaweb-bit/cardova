import type { CardTheme } from '../../api/card';

interface PreviewTheme {
  card: string;
  name: string;
  subtitle: string;
  bio: string;
  iconBg: string;
  badge: string;
  sectionTitle: string;
  sectionBg: string;
  sectionBorder: string;
  linkBtn: string;
}

export const PREVIEW_THEMES: Record<CardTheme, PreviewTheme> = {
  minimal: {
    card: 'bg-white text-zinc-900 shadow-xl',
    name: 'text-zinc-900',
    subtitle: 'text-zinc-600',
    bio: 'text-zinc-700',
    iconBg: 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700',
    badge: 'text-zinc-400',
    sectionTitle: 'text-zinc-800',
    sectionBg: 'bg-zinc-50',
    sectionBorder: 'border-zinc-200',
    linkBtn: 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700',
  },
  bold: {
    card: 'bg-zinc-900 text-white border border-zinc-700',
    name: 'text-white',
    subtitle: 'text-zinc-400',
    bio: 'text-zinc-300',
    iconBg: 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300',
    badge: 'text-zinc-600',
    sectionTitle: 'text-zinc-200',
    sectionBg: 'bg-zinc-800/50',
    sectionBorder: 'border-zinc-700',
    linkBtn: 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300',
  },
  glass: {
    card: 'bg-white/10 backdrop-blur-2xl text-white border border-white/20',
    name: 'text-white',
    subtitle: 'text-white/70',
    bio: 'text-white/80',
    iconBg: 'bg-white/10 hover:bg-white/20 text-white/80',
    badge: 'text-white/30',
    sectionTitle: 'text-white/90',
    sectionBg: 'bg-white/5',
    sectionBorder: 'border-white/10',
    linkBtn: 'bg-white/10 hover:bg-white/20 text-white/80',
  },
  neon: {
    card: 'bg-zinc-950 text-white border border-green-400/30 shadow-lg shadow-green-400/10',
    name: 'text-green-300',
    subtitle: 'text-cyan-400/80',
    bio: 'text-zinc-300',
    iconBg: 'bg-green-400/10 hover:bg-green-400/20 text-green-300',
    badge: 'text-green-400/30',
    sectionTitle: 'text-green-300',
    sectionBg: 'bg-green-400/5',
    sectionBorder: 'border-green-400/20',
    linkBtn: 'bg-green-400/10 hover:bg-green-400/20 text-green-300',
  },
  sunset: {
    card: 'bg-white/10 backdrop-blur-2xl text-white border border-white/20',
    name: 'text-white',
    subtitle: 'text-orange-100/80',
    bio: 'text-white/80',
    iconBg: 'bg-white/10 hover:bg-white/20 text-white/90',
    badge: 'text-white/30',
    sectionTitle: 'text-white/90',
    sectionBg: 'bg-white/5',
    sectionBorder: 'border-white/10',
    linkBtn: 'bg-white/10 hover:bg-white/20 text-white/90',
  },
  ocean: {
    card: 'bg-white/10 backdrop-blur-2xl text-white border border-white/20',
    name: 'text-white',
    subtitle: 'text-cyan-100/80',
    bio: 'text-white/80',
    iconBg: 'bg-white/10 hover:bg-white/20 text-white/90',
    badge: 'text-white/30',
    sectionTitle: 'text-white/90',
    sectionBg: 'bg-white/5',
    sectionBorder: 'border-white/10',
    linkBtn: 'bg-white/10 hover:bg-white/20 text-white/90',
  },
};

/** Backdrop behind the translucent themes. */
export const PREVIEW_BACKDROPS: Partial<Record<CardTheme, string>> = {
  glass: 'bg-gradient-to-br from-brand-600 via-purple-600 to-pink-600',
  sunset: 'bg-gradient-to-br from-orange-500 via-rose-500 to-pink-600',
  ocean: 'bg-gradient-to-br from-blue-600 via-cyan-600 to-teal-500',
};
