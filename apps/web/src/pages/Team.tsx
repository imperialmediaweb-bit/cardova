import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import Navbar from '../components/layout/Navbar';
import CreateTeam from '../components/team/CreateTeam';
import InviteList from '../components/team/InviteList';
import TeamView from '../components/team/TeamView';
import Spinner from '../components/ui/Spinner';
import { teamApi } from '../api/team';
import { useTeamAction } from '../hooks/useTeamAction';
import { hasFeature } from '../lib/plan';
import { useAuthStore } from '../stores/authStore';

export default function Team() {
  const { user } = useAuthStore();
  const [teamName, setTeamName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');

  const { data: team, isLoading } = useQuery({
    queryKey: ['team'],
    queryFn: () => teamApi.getTeam().then((r) => r.data.data),
  });

  const { data: invites } = useQuery({
    queryKey: ['team-invites'],
    queryFn: () => teamApi.listInvites().then((r) => r.data.data),
    enabled: !team,
  });

  const createTeam = useTeamAction({
    run: (name: string) => teamApi.createTeam(name),
    success: 'Team created',
    failure: 'Failed to create team',
    onDone: () => setTeamName(''),
  });
  const inviteMember = useTeamAction({
    run: (email: string) => teamApi.inviteMember(email),
    success: (res) => res.data.data?.message || 'Invitation sent',
    failure: 'Failed to send invitation',
    onDone: () => setInviteEmail(''),
  });
  const removeMember = useTeamAction({
    run: (memberId: string) => teamApi.removeMember(memberId),
    success: 'Member removed',
    failure: 'Failed to remove member',
  });
  const deleteTeam = useTeamAction({
    run: () => teamApi.deleteTeam(),
    success: 'Team deleted',
    failure: 'Failed to delete team',
  });
  const leaveTeam = useTeamAction({
    run: () => teamApi.leaveTeam(),
    success: 'You left the team',
    failure: 'Failed to leave team',
  });
  const acceptInvite = useTeamAction({
    run: (inviteId: string) => teamApi.acceptInvite(inviteId),
    success: 'Welcome to the team',
    failure: 'Failed to accept invitation',
  });
  const declineInvite = useTeamAction({
    run: (inviteId: string) => teamApi.declineInvite(inviteId),
    success: 'Invitation declined',
    failure: 'Failed to decline invitation',
  });

  const isOwner = !!team && team.owner.id === user?.id;
  const pendingInvites = team?.invites ?? [];
  const seatsUsed = team ? team.members.length + pendingInvites.length : 0;

  return (
    <>
      <Helmet>
        <title>Team — Cardova</title>
      </Helmet>
      <Navbar />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-6">
          <h1 className="font-board text-3xl font-bold uppercase tracking-[0.06em] text-zinc-100">
            Team
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Bring your colleagues' cards together under one team
          </p>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : team ? (
          <TeamView
            team={team}
            isOwner={isOwner}
            seatsUsed={seatsUsed}
            inviteEmail={inviteEmail}
            onInviteEmailChange={setInviteEmail}
            onInvite={() => inviteMember.mutate(inviteEmail.trim())}
            inviting={inviteMember.isPending}
            onRemove={(member) => {
              if (window.confirm(`Remove ${member.name} from the team?`))
                removeMember.mutate(member.id);
            }}
            onDelete={() => {
              if (window.confirm('Delete this team? Members keep their cards.'))
                deleteTeam.mutate();
            }}
            deleting={deleteTeam.isPending}
            onLeave={() => {
              if (window.confirm(`Leave ${team.name}?`)) leaveTeam.mutate();
            }}
            leaving={leaveTeam.isPending}
          />
        ) : (
          <div className="space-y-6">
            {invites && invites.length > 0 && (
              <InviteList
                invites={invites}
                onAccept={(id) => acceptInvite.mutate(id)}
                onDecline={(id) => declineInvite.mutate(id)}
                busy={acceptInvite.isPending || declineInvite.isPending}
              />
            )}

            <CreateTeam
              canCreate={hasFeature(user, 'teams')}
              name={teamName}
              onNameChange={setTeamName}
              onCreate={(name) => createTeam.mutate(name)}
              creating={createTeam.isPending}
            />
          </div>
        )}
      </div>
    </>
  );
}
