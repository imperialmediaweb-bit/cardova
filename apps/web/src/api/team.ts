import { client } from './client';

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  cards: { username: string }[];
}

export interface Team {
  id: string;
  name: string;
  maxCards: number;
  owner: { id: string; name: string; email: string };
  members: TeamMember[];
  /** Only returned to the team owner. */
  invites?: { id: string; createdAt: string; user: { email: string } }[];
}

export interface TeamInvite {
  id: string;
  teamId: string;
  teamName: string;
  ownerName: string;
  createdAt: string;
}

type Envelope<T> = { success: boolean; data: T };

export const teamApi = {
  getTeam: () => client.get<Envelope<Team | null>>('/team'),
  createTeam: (name: string) => client.post<Envelope<Team>>('/team', { name }),
  updateTeam: (data: { name?: string }) => client.put<Envelope<Team>>('/team', data),
  deleteTeam: () => client.delete<{ success: boolean }>('/team'),
  inviteMember: (email: string) =>
    client.post<Envelope<{ message: string }>>('/team/invite', { email }),
  removeMember: (memberId: string) =>
    client.delete<{ success: boolean }>(`/team/members/${memberId}`),
  listInvites: () => client.get<Envelope<TeamInvite[]>>('/team/invites'),
  acceptInvite: (inviteId: string) =>
    client.post<Envelope<{ message: string }>>(`/team/invites/${inviteId}/accept`),
  declineInvite: (inviteId: string) =>
    client.delete<Envelope<{ message: string }>>(`/team/invites/${inviteId}`),
  leaveTeam: () => client.post<Envelope<{ message: string }>>('/team/leave'),
};
