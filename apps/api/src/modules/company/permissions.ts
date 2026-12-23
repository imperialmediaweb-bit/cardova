/** What an employee may do with the company cards assigned to them. */
export const EMPLOYEE_PERMISSIONS = [
  'edit_card',
  'change_design',
  'publish_card',
  'view_analytics',
  'manage_leads',
] as const;

/** What an administrator may do across the company. Owners can always do everything. */
export const ADMIN_PERMISSIONS = [
  'manage_employees',
  'manage_cards',
  'manage_branding',
  'manage_structure',
  'view_analytics',
  'manage_leads',
] as const;

/** These affect everyone, so an administrator of one department or location never has them. */
export const COMPANY_WIDE: readonly string[] = ['manage_branding', 'manage_structure'];

export type EmployeePermission = (typeof EMPLOYEE_PERMISSIONS)[number];
export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

export const DEFAULT_EMPLOYEE_PERMISSIONS: EmployeePermission[] = [
  'edit_card',
  'view_analytics',
  'manage_leads',
];

export const ROLES = ['owner', 'admin', 'employee'] as const;
export const SCOPES = ['company', 'department', 'location'] as const;

export const defaultPermissions = (role: string): string[] =>
  role === 'admin' ? [...ADMIN_PERMISSIONS] : DEFAULT_EMPLOYEE_PERMISSIONS;

/** Drops keys that do not belong to the role. */
export const cleanPermissions = (role: string, permissions: string[]): string[] => {
  const known: readonly string[] = role === 'admin' ? ADMIN_PERMISSIONS : EMPLOYEE_PERMISSIONS;
  return known.filter((permission) => permissions.includes(permission));
};
