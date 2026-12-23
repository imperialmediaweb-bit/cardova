import { client } from './client';
import type { Member } from './company';
import type { Plan } from './plans';
import type { Subscription } from './stripe';

export interface AdminStats {
  totalUsers: number;
  paidUsers: number;
  totalCards: number;
  totalViews: number;
  totalRevenue: number;
  newUsersLast30: number;
  /** Recurring revenue in dollars, before discounts. */
  mrr: number;
  arr: number;
  monthlySubscriptions: number;
  annualSubscriptions: number;
  recentUsers: Array<{
    id: string;
    name: string;
    email: string;
    plan: { id: string; name: string };
    createdAt: string;
  }>;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  plan: { id: string; name: string };
  /** Normally one at most; every live one is listed because each is charged. */
  subscriptions: (Omit<Subscription, 'planId'> & {
    id: string;
    plan: { id: string; name: string };
  })[];
  emailVerified: boolean;
  aiCreditsUsed: number;
  createdAt: string;
  cards: { id: string; username: string; cardType: string; companyId: string | null }[];
}

export type AdminUserSummary = Pick<
  AdminUser,
  'id' | 'name' | 'email' | 'role' | 'plan' | 'createdAt'
>;

export interface UsersResponse {
  users: AdminUser[];
  total: number;
  pages: number;
  page: number;
}

export interface AdminPlan extends Plan {
  active: boolean;
  sortOrder: number;
  userCount: number;
}

export type PlanInput = Omit<AdminPlan, 'id' | 'userCount' | 'sortOrder'>;

export interface Coupon {
  id: string;
  code: string;
  active: boolean;
  percentOff: number | null;
  /** In cents. */
  amountOff: number | null;
  duration: 'once' | 'repeating' | 'forever';
  months: number | null;
  timesRedeemed: number;
  maxRedemptions: number | null;
  expiresAt: string | null;
}

export interface CouponInput {
  code: string;
  type: 'percent' | 'amount';
  /** Percent, or cents for a fixed amount. */
  value: number;
  duration: Coupon['duration'];
  months?: number;
  maxRedemptions?: number;
  expiresAt?: string;
}

export interface AdminCompany {
  id: string;
  name: string;
  website: string;
  suspended: boolean;
  createdAt: string;
  owner: {
    id: string;
    name: string;
    email: string;
    plan: { name: string; cardLimit: number | null };
  };
  members: number;
  cards: number;
  invites: number;
}

export interface AdminCompanyDetail extends AdminCompany {
  leads: number;
  employeeList: Member[];
  cardList: {
    id: string;
    username: string;
    displayName: string;
    isPublished: boolean;
    overLimit: boolean;
  }[];
}

type CompanyResponse = { success: boolean; data: AdminCompanyDetail };

export const adminApi = {
  listCompanies: (page: number, search?: string) =>
    client.get<{
      success: boolean;
      data: { companies: AdminCompany[]; total: number; page: number; pages: number };
    }>('/admin/companies', { params: { page, search } }),

  getCompany: (id: string) => client.get<CompanyResponse>(`/admin/companies/${id}`),

  updateCompany: (id: string, data: { name?: string; suspended?: boolean }) =>
    client.put<CompanyResponse>(`/admin/companies/${id}`, data),

  deleteCompany: (id: string) => client.delete(`/admin/companies/${id}`),

  setEmployeeActive: (companyId: string, memberId: string, active: boolean) =>
    client.put<CompanyResponse>(`/admin/companies/${companyId}/members/${memberId}`, { active }),

  removeEmployee: (companyId: string, memberId: string) =>
    client.delete<CompanyResponse>(`/admin/companies/${companyId}/members/${memberId}`),

  setRenewal: (userId: string, cancel: boolean) =>
    client.put<{ success: boolean }>(`/admin/users/${userId}/subscription`, { cancel }),

  listPlans: () => client.get<{ success: boolean; data: AdminPlan[] }>('/admin/plans'),

  createPlan: (data: PlanInput) =>
    client.post<{ success: boolean; data: AdminPlan }>('/admin/plans', data),

  updatePlan: (id: string, data: Partial<PlanInput>) =>
    client.put<{ success: boolean; data: AdminPlan }>(`/admin/plans/${id}`, data),

  listCoupons: () => client.get<{ success: boolean; data: Coupon[] }>('/admin/coupons'),

  createCoupon: (data: CouponInput) =>
    client.post<{ success: boolean; data: Coupon }>('/admin/coupons', data),

  deactivateCoupon: (id: string) =>
    client.delete<{ success: boolean; data: Coupon }>(`/admin/coupons/${id}`),

  getStats: () => client.get<{ success: boolean; data: AdminStats }>('/admin/stats'),

  listUsers: (page: number = 1, search?: string) =>
    client.get<{ success: boolean; data: UsersResponse }>('/admin/users', {
      params: { page, search },
    }),

  updateUser: (userId: string, data: { role?: string; planId?: string }) =>
    client.put<{ success: boolean; data: AdminUserSummary }>(`/admin/users/${userId}`, data),

  deleteUser: (userId: string) =>
    client.delete<{ success: boolean; data: { message: string } }>(`/admin/users/${userId}`),
};
