import { client } from './client';
import type { CardTheme } from './card';

export type CompanyRole = 'owner' | 'admin' | 'employee';
export type AdminScope = 'company' | 'department' | 'location';

export interface Company {
  id: string;
  name: string;
  website: string;
  logoUrl: string | null;
  primaryColor: string | null;
  cardTheme: CardTheme | null;
  applyBranding: boolean;
  suspended: boolean;
  /** False when the owner's plan no longer includes a company workspace. */
  planActive: boolean;
  ownerName: string;
  features: {
    multiAdmin: boolean;
    departments: boolean;
    locations: boolean;
    advancedPermissions: boolean;
    premiumThemes: boolean;
  };
  me: {
    memberId: string;
    role: CompanyRole;
    isManager: boolean;
    permissions: string[];
    scope: AdminScope;
  };
  /** Only for people who manage the company. A null card limit means unlimited. */
  plan?: { name: string; cardLimit: number | null; slotsUsed: number };
  counts?: { employees: number; cards: number };
}

interface Named {
  id: string;
  name: string;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  jobTitle: string;
  role: CompanyRole;
  permissions: string[];
  scope: AdminScope;
  active: boolean;
  createdAt: string;
  department: Named | null;
  location: Named | null;
  cards: { id: string; username: string; displayName: string }[];
}

export interface Invite {
  id: string;
  email: string;
  name: string;
  jobTitle: string;
  role: CompanyRole;
  expiresAt: string;
  createdAt: string;
  department: Named | null;
  location: Named | null;
  card: { id: string; displayName: string; username: string } | null;
}

export interface InviteResult {
  invite: Invite;
  link: string;
  /** False when no email provider is set up, so the link has to be shared by hand. */
  emailed: boolean;
}

export interface MyInvite {
  id: string;
  companyName: string;
  ownerName: string;
  createdAt: string;
}

export interface JoinPreview {
  companyName: string;
  logoUrl: string | null;
  email: string;
  name: string;
  jobTitle: string;
}

export interface CompanyCard {
  id: string;
  username: string;
  displayName: string;
  title: string;
  avatarUrl: string | null;
  isPublished: boolean;
  overLimit: boolean;
  createdAt: string;
  member: {
    id: string;
    name: string;
    active: boolean;
    department: { name: string } | null;
    location: { name: string } | null;
  } | null;
}

export interface Structure {
  departments: { id: string; name: string; members: number }[];
  locations: { id: string; name: string; address: string; members: number }[];
}

export interface CompanyLead {
  id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  card: { id: string; displayName: string; username: string; member: { name: string } | null };
}

export interface CompanyAnalytics {
  totals: { views: number; clicks: number; leads: number; totalViews: number };
  days: { date: string; count: number }[];
  cards: {
    id: string;
    username: string;
    displayName: string;
    employee: string | null;
    department: string | null;
    totalViews: number;
    views: number;
    clicks: number;
    leads: number;
  }[];
}

export interface PersonInput {
  name: string;
  jobTitle: string;
  role?: 'admin' | 'employee';
  permissions?: string[];
  scope?: AdminScope;
  departmentId?: string | null;
  locationId?: string | null;
}

export interface LeadFilter {
  page?: number;
  cardId?: string;
  search?: string;
  unread?: 'true';
}

type Envelope<T> = { success: boolean; data: T };

/** Every answer comes in the same envelope; callers only need what is inside. */
const unwrap = <T>(request: Promise<{ data: Envelope<T> }>) => request.then((res) => res.data.data);
const get = <T>(path: string, params?: object) =>
  unwrap(client.get<Envelope<T>>(`/company${path}`, { params }));
const post = <T>(path: string, body?: object) =>
  unwrap(client.post<Envelope<T>>(`/company${path}`, body));
const put = <T>(path: string, body: object) =>
  unwrap(client.put<Envelope<T>>(`/company${path}`, body));
const remove = <T = { message: string }>(path: string) =>
  unwrap(client.delete<Envelope<T>>(`/company${path}`));

export const companyApi = {
  get: () => get<Company | null>(''),
  create: (name: string) => post<Company>('', { name }),
  update: (
    data: Partial<
      Pick<Company, 'name' | 'website' | 'primaryColor' | 'cardTheme' | 'applyBranding'>
    >,
  ) => put<Company>('', data),
  delete: () => remove(''),
  leave: () => post<{ message: string }>('/leave'),
  uploadLogo: (file: File) => {
    const form = new FormData();
    form.append('logo', file);
    return unwrap(
      client.post<Envelope<{ logoUrl: string }>>('/company/logo', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }),
    );
  },
  removeLogo: () => remove<{ logoUrl: null }>('/logo'),

  listMembers: () => get<Member[]>('/members'),
  updateMember: (id: string, data: Partial<PersonInput> & { active?: boolean }) =>
    put<Member>(`/members/${id}`, data),
  removeMember: (id: string) => remove(`/members/${id}`),

  listInvites: () => get<Invite[]>('/invites'),
  invite: (data: PersonInput & { email: string; cardId?: string | null; resetCard?: boolean }) =>
    post<InviteResult>('/invites', data),
  resendInvite: (id: string) => post<InviteResult>(`/invites/${id}/resend`),
  cancelInvite: (id: string) => remove(`/invites/${id}`),

  listMyInvites: () => get<MyInvite[]>('/my-invites'),
  acceptMyInvite: (id: string) => post<{ message: string }>(`/my-invites/${id}/accept`),
  declineMyInvite: (id: string) => remove(`/my-invites/${id}`),

  previewJoin: (token: string) => get<JoinPreview>(`/join/${token}`),
  join: (token: string) => post<{ message: string }>(`/join/${token}`),
  declineJoin: (token: string) => remove(`/join/${token}`),
  registerAndJoin: (token: string, data: { name: string; password: string }) =>
    post<{ email: string; verified: boolean }>(`/join/${token}/register`, data),

  listCards: () => get<CompanyCard[]>('/cards'),
  createCard: (displayName: string, memberId: string | null) =>
    post<CompanyCard>('/cards', { displayName, memberId }),
  assignCard: (cardId: string, memberId: string | null, reset = false) =>
    put<CompanyCard>(`/cards/${cardId}/assign`, { memberId, reset }),
  adoptCard: (cardId: string) => post<CompanyCard>(`/cards/${cardId}/adopt`),

  getStructure: () => get<Structure>('/structure'),
  createDepartment: (name: string) => post('/departments', { name }),
  renameDepartment: (id: string, name: string) => put(`/departments/${id}`, { name }),
  deleteDepartment: (id: string) => remove(`/departments/${id}`),
  createLocation: (name: string, address: string) => post('/locations', { name, address }),
  updateLocation: (id: string, name: string, address: string) =>
    put(`/locations/${id}`, { name, address }),
  deleteLocation: (id: string) => remove(`/locations/${id}`),

  getAnalytics: () => get<CompanyAnalytics>('/analytics'),
  listLeads: (filter: LeadFilter) =>
    get<{ leads: CompanyLead[]; total: number; unread: number; page: number; pages: number }>(
      '/leads',
      filter,
    ),
  setLeadRead: (id: string, isRead: boolean) => put(`/leads/${id}`, { isRead }),
  deleteLead: (id: string) => remove(`/leads/${id}`),
  exportLeads: (filter: LeadFilter) =>
    client
      .get<Blob>('/company/leads/export', { params: filter, responseType: 'blob' })
      .then((res) => res.data),
};
