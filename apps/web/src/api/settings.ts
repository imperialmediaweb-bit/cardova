import { client } from './client';
import type { User } from '../stores/authStore';

export const settingsApi = {
  updateProfile: (data: { name?: string; email?: string }) =>
    client.put<{ success: boolean; data: User }>('/settings/profile', data),

  cancelEmailChange: () =>
    client.delete<{ success: boolean; data: { message: string } }>('/settings/email-change'),

  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    client.put<{ success: boolean; data: { message: string } }>('/settings/password', data),

  deleteAccount: (password: string) =>
    client.delete<{ success: boolean; data: { message: string } }>('/settings/account', {
      data: { password },
    }),

  getSessions: () =>
    client.get<{
      success: boolean;
      data: Array<{ id: string; createdAt: string; expiresAt: string }>;
    }>('/settings/sessions'),

  revokeAllSessions: () =>
    client.delete<{ success: boolean; data: { message: string } }>('/settings/sessions'),
};
