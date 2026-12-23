import {
  Twitter,
  Linkedin,
  Github,
  Instagram,
  Globe,
  Mail,
  Phone,
  ExternalLink,
  Briefcase,
  Code,
  Palette,
  Camera,
  Wrench,
  Heart,
  BookOpen,
  ShoppingBag,
  Link,
  Calendar,
  FileText,
  Map,
  Star,
  Menu,
} from 'lucide-react';
import type { BusinessHour, SocialLinks } from '../../api/card';

const SOCIAL_NETWORKS = [
  { key: 'twitter', icon: Twitter, label: 'Twitter' },
  { key: 'linkedin', icon: Linkedin, label: 'LinkedIn' },
  { key: 'github', icon: Github, label: 'GitHub' },
  { key: 'instagram', icon: Instagram, label: 'Instagram' },
  { key: 'website', icon: Globe, label: 'Website' },
  { key: 'email', icon: Mail, label: 'Email' },
  { key: 'phone', icon: Phone, label: 'Phone' },
] as const;

const SERVICE_ICONS: Record<string, React.ElementType> = {
  briefcase: Briefcase,
  code: Code,
  palette: Palette,
  camera: Camera,
  wrench: Wrench,
  heart: Heart,
  'book-open': BookOpen,
  'shopping-bag': ShoppingBag,
};

const LINK_ICONS: Record<string, React.ElementType> = {
  link: Link,
  calendar: Calendar,
  'shopping-bag': ShoppingBag,
  camera: Camera,
  'file-text': FileText,
  map: Map,
  star: Star,
  menu: Menu,
  'external-link': ExternalLink,
};

export const getServiceIcon = (icon?: string) => SERVICE_ICONS[icon || 'briefcase'] || Briefcase;

export const getLinkIcon = (icon?: string) => LINK_ICONS[icon || 'link'] || Link;

/** Links are typed by hand, so the protocol is often missing. */
export function externalUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
const PHONE = /^[+(]?\d[\d\s()./-]{2,}(?:(?:ext\.?|x)\s?\d+)?$/i;

/** What is wrong with a social link, or null. The server applies the same rules. */
export function socialLinkProblem(network: keyof SocialLinks, raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (network === 'email') return EMAIL.test(value) ? null : 'Enter a valid email address';
  if (network === 'phone') return PHONE.test(value) ? null : 'Enter a valid phone number';
  const problem = 'Enter a web address that starts with https://';
  if (/\s/.test(value)) return problem;
  try {
    const url = new URL(externalUrl(value));
    return url.hostname.includes('.') && !url.username && !url.password ? null : problem;
  } catch {
    return problem;
  }
}

/** Cards saved before hours were required can have an open day without them. */
export function hoursLabel({ open, close, closed }: BusinessHour): string {
  if (closed) return 'Closed';
  return open && close ? `${open} — ${close}` : 'Open';
}

function socialUrl(network: keyof SocialLinks, value: string): string {
  if (network === 'email') return `mailto:${value}`;
  if (network === 'phone') return `tel:${value}`;
  return externalUrl(value);
}

/** The social links a card has filled in, ready to render. */
export function getActiveSocials(socialLinks: SocialLinks | undefined) {
  return SOCIAL_NETWORKS.flatMap(({ key, icon, label }) => {
    const value = socialLinks?.[key];
    if (!value) return [];
    return {
      key,
      icon,
      label,
      value,
      href: socialUrl(key, value),
      target: key === 'email' || key === 'phone' ? undefined : '_blank',
    };
  });
}
