import type { Company } from '../api/company';

/** Permissions as the owner sees them. The keys match the API. */
export const EMPLOYEE_PERMISSIONS = {
  edit_card: 'Edit their card details',
  change_design: 'Change the card theme',
  publish_card: 'Publish or hide the card',
  view_analytics: 'See analytics of their card',
  manage_leads: 'See and manage leads of their card',
} as const;

export const ADMIN_PERMISSIONS = {
  manage_employees: 'Invite, edit and remove employees',
  manage_cards: 'Create, edit and assign cards',
  manage_branding: 'Change company details and branding',
  manage_structure: 'Manage departments and locations',
  view_analytics: 'See company analytics',
  manage_leads: 'See, export and delete company leads',
} as const;

export const DEFAULT_EMPLOYEE_PERMISSIONS = ['edit_card', 'view_analytics', 'manage_leads'];
export const ALL_ADMIN_PERMISSIONS = Object.keys(ADMIN_PERMISSIONS);

/** These affect everyone, so an administrator of one department or location never has them. */
export const COMPANY_WIDE = ['manage_branding', 'manage_structure'];

export type AdminPermission = keyof typeof ADMIN_PERMISSIONS;

export const canManage = (company: Company, permission: AdminPermission) =>
  company.me.role === 'owner' ||
  (company.me.isManager &&
    company.me.permissions.includes(permission) &&
    !(company.me.scope !== 'company' && COMPANY_WIDE.includes(permission)));

/** Black or white, whichever reads better on the color. */
export function readableOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#111111' : '#ffffff';
}

/** Button colors for a branded card, or nothing to keep the theme's own. */
export const brandButton = (color: string | null | undefined) =>
  color ? { backgroundColor: color, color: readableOn(color) } : undefined;
