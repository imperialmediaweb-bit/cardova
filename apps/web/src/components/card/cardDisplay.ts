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
import type { SocialLinks } from '../../api/card';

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
  return url.startsWith('http') ? url : `https://${url}`;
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
