import type { CardTheme } from '../../api/card';

export interface PublicCardTheme {
  bg: string;
  card: string;
  name: string;
  subtitle: string;
  bio: string;
  iconBg: string;
  contactBtn: string;
  badge: string;
  actionBtn: string;
  sectionTitle: string;
  sectionBg: string;
  sectionBorder: string;
  linkBtn: string;
  /** Lead form inputs. */
  field: string;
}

const DARK_FIELD =
  'bg-black/20 border-white/10 text-white placeholder-white/40 focus:ring-white/30';

const THEMES: Record<CardTheme, PublicCardTheme> = {
  minimal: {
    bg: 'bg-zinc-50 min-h-screen',
    card: 'bg-white shadow-2xl shadow-zinc-200/50',
    name: 'text-zinc-900',
    subtitle: 'text-zinc-600',
    bio: 'text-zinc-700',
    iconBg: 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700',
    contactBtn: 'bg-zinc-900 hover:bg-zinc-800 text-white',
    badge: 'text-zinc-400',
    actionBtn: 'text-zinc-500 hover:text-zinc-700 bg-zinc-100 hover:bg-zinc-200',
    sectionTitle: 'text-zinc-800',
    sectionBg: 'bg-zinc-50',
    sectionBorder: 'border-zinc-200',
    linkBtn: 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700',
    field: 'bg-white border-zinc-300 text-zinc-900 placeholder-zinc-500 focus:ring-zinc-400',
  },
  bold: {
    bg: 'bg-zinc-950 min-h-screen',
    card: 'bg-zinc-900 border border-zinc-800',
    name: 'text-white',
    subtitle: 'text-zinc-400',
    bio: 'text-zinc-300',
    iconBg: 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300',
    contactBtn: 'bg-brass-400 hover:bg-brass-300 text-zinc-950',
    badge: 'text-zinc-600',
    actionBtn: 'text-zinc-500 hover:text-zinc-300 bg-zinc-800 hover:bg-zinc-700',
    sectionTitle: 'text-zinc-200',
    sectionBg: 'bg-zinc-800/50',
    sectionBorder: 'border-zinc-700',
    linkBtn: 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300',
    field: DARK_FIELD,
  },
  glass: {
    bg: 'min-h-screen bg-gradient-to-br from-brass-600 via-brass-800 to-zinc-950',
    card: 'bg-white/10 backdrop-blur-2xl border border-white/20',
    name: 'text-white',
    subtitle: 'text-white/70',
    bio: 'text-white/80',
    iconBg: 'bg-white/10 hover:bg-white/20 text-white/90',
    contactBtn: 'bg-white hover:bg-white/90 text-zinc-900',
    badge: 'text-white/50',
    actionBtn: 'text-white/50 hover:text-white/80 bg-white/10 hover:bg-white/20',
    sectionTitle: 'text-white/90',
    sectionBg: 'bg-white/5',
    sectionBorder: 'border-white/10',
    linkBtn: 'bg-white/10 hover:bg-white/20 text-white/80',
    field: DARK_FIELD,
  },
  neon: {
    bg: 'bg-zinc-950 min-h-screen',
    card: 'bg-zinc-950 border border-green-400/30 shadow-lg shadow-green-400/10',
    name: 'text-green-300',
    subtitle: 'text-cyan-400/80',
    bio: 'text-zinc-300',
    iconBg: 'bg-green-400/10 hover:bg-green-400/20 text-green-300',
    contactBtn: 'bg-green-500 hover:bg-green-600 text-white',
    badge: 'text-green-400/30',
    actionBtn: 'text-green-400/50 hover:text-green-300 bg-green-400/10 hover:bg-green-400/20',
    sectionTitle: 'text-green-300',
    sectionBg: 'bg-green-400/5',
    sectionBorder: 'border-green-400/20',
    linkBtn: 'bg-green-400/10 hover:bg-green-400/20 text-green-300',
    field: DARK_FIELD,
  },
  sunset: {
    bg: 'min-h-screen bg-gradient-to-br from-orange-500 via-rose-500 to-pink-600',
    card: 'bg-white/10 backdrop-blur-2xl border border-white/20',
    name: 'text-white',
    subtitle: 'text-orange-100/80',
    bio: 'text-white/80',
    iconBg: 'bg-white/10 hover:bg-white/20 text-white/90',
    contactBtn: 'bg-white hover:bg-white/90 text-zinc-900',
    badge: 'text-white/50',
    actionBtn: 'text-white/50 hover:text-white/80 bg-white/10 hover:bg-white/20',
    sectionTitle: 'text-white/90',
    sectionBg: 'bg-white/5',
    sectionBorder: 'border-white/10',
    linkBtn: 'bg-white/10 hover:bg-white/20 text-white/90',
    field: DARK_FIELD,
  },
  ocean: {
    bg: 'min-h-screen bg-gradient-to-br from-blue-600 via-cyan-600 to-teal-500',
    card: 'bg-white/10 backdrop-blur-2xl border border-white/20',
    name: 'text-white',
    subtitle: 'text-cyan-100/80',
    bio: 'text-white/80',
    iconBg: 'bg-white/10 hover:bg-white/20 text-white/90',
    contactBtn: 'bg-white hover:bg-white/90 text-zinc-900',
    badge: 'text-white/50',
    actionBtn: 'text-white/50 hover:text-white/80 bg-white/10 hover:bg-white/20',
    sectionTitle: 'text-white/90',
    sectionBg: 'bg-white/5',
    sectionBorder: 'border-white/10',
    linkBtn: 'bg-white/10 hover:bg-white/20 text-white/90',
    field: DARK_FIELD,
  },
};

export const getPublicCardTheme = (theme: CardTheme): PublicCardTheme =>
  THEMES[theme] || THEMES.minimal;
