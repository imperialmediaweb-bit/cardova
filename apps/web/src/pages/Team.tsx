import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, LogOut, Mail, Trash2, UserPlus, Users, X } from 'lucide-react';
import toast from 'react-hot-toast';
import Navbar from '../components/layout/Navbar';
import Spinner from '../components/ui/Spinner';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import { teamApi, Team as TeamData, TeamInvite } from '../api/team';
import { useAuthStore } from '../stores/authStore';
import { publicCardUrl } from '../config/site';

function errorMessage(err: unknown, fallback: string): string {
  const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
  return message || fallback;
}

export default function Team() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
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

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['team'] });
    queryClient.invalidateQueries({ queryKey: ['team-invites'] });
  };

  const createMutation = useMutation({
    mutationFn: (name: string) => teamApi.createTeam(name),
    onSuccess: () => {
      setTeamName('');
      refresh();
      toast.success('Team created');
    },
    onError: (err) => toast.error(errorMessage(err, 'Failed to create team')),
  });

  const inviteMutation = useMutation({
    mutationFn: (email: string) => teamApi.inviteMember(email),
    onSuccess: (res) => {
      setInviteEmail('');
      refresh();
      toast.success(res.data.data?.message || 'Invitation sent');
    },
    onError: (err) => toast.error(errorMessage(err, 'Failed to send invitation')),
  });

  const removeMutation = useMutation({
    mutationFn: (memberId: string) => teamApi.removeMember(memberId),
    onSuccess: () => {
      refresh();
      toast.success('Member removed');
    },
    onError: (err) => toast.error(errorMessage(err, 'Failed to remove member')),
  });

  const deleteMutation = useMutation({
    mutationFn: () => teamApi.deleteTeam(),
    onSuccess: () => {
      refresh();
      toast.success('Team deleted');
    },
    onError: (err) => toast.error(errorMessage(err, 'Failed to delete team')),
  });

  const leaveMutation = useMutation({
    mutationFn: () => teamApi.leaveTeam(),
    onSuccess: () => {
      refresh();
      toast.success('You left the team');
    },
    onError: (err) => toast.error(errorMessage(err, 'Failed to leave team')),
  });

  const acceptMutation = useMutation({
    mutationFn: (inviteId: string) => teamApi.acceptInvite(inviteId),
    onSuccess: () => {
      refresh();
      toast.success('Welcome to the team');
    },
    onError: (err) => toast.error(errorMessage(err, 'Failed to accept invitation')),
  });

  const declineMutation = useMutation({
    mutationFn: (inviteId: string) => teamApi.declineInvite(inviteId),
    onSuccess: () => {
      refresh();
      toast.success('Invitation declined');
    },
    onError: (err) => toast.error(errorMessage(err, 'Failed to decline invitation')),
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
            onInvite={() => inviteMutation.mutate(inviteEmail.trim())}
            inviting={inviteMutation.isPending}
            onRemove={(member) => {
              if (window.confirm(`Remove ${member.name} from the team?`))
                removeMutation.mutate(member.id);
            }}
            onDelete={() => {
              if (window.confirm('Delete this team? Members keep their cards.'))
                deleteMutation.mutate();
            }}
            deleting={deleteMutation.isPending}
            onLeave={() => {
              if (window.confirm(`Leave ${team.name}?`)) leaveMutation.mutate();
            }}
            leaving={leaveMutation.isPending}
          />
        ) : (
          <div className="space-y-6">
            {invites && invites.length > 0 && (
              <InviteList
                invites={invites}
                onAccept={(id) => acceptMutation.mutate(id)}
                onDecline={(id) => declineMutation.mutate(id)}
                busy={acceptMutation.isPending || declineMutation.isPending}
              />
            )}

            <section className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-xl">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-brass-500/10 flex items-center justify-center">
                  <Users className="w-5 h-5 text-brass-400" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-zinc-100">Create a team</h2>
                  <p className="text-xs text-zinc-500">
                    Invite up to 5 people. Each member keeps their own account and cards.
                  </p>
                </div>
              </div>

              {user?.isPro ? (
                <form
                  className="flex flex-col sm:flex-row gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (teamName.trim()) createMutation.mutate(teamName.trim());
                  }}
                >
                  <div className="flex-1">
                    <Input
                      label="Team name"
                      value={teamName}
                      maxLength={100}
                      placeholder="Acme Sales"
                      onChange={(e) => setTeamName(e.target.value)}
                    />
                  </div>
                  <Button
                    type="submit"
                    className="sm:self-end"
                    isLoading={createMutation.isPending}
                    disabled={!teamName.trim()}
                  >
                    Create team
                  </Button>
                </form>
              ) : (
                <p className="text-sm text-zinc-400">
                  Teams are part of Pro.{' '}
                  <Link to="/billing" className="text-brass-400 hover:text-brass-300">
                    Upgrade to create one
                  </Link>
                  . You can still join a team when someone invites you.
                </p>
              )}
            </section>
          </div>
        )}
      </div>
    </>
  );
}

interface TeamViewProps {
  team: TeamData;
  isOwner: boolean;
  seatsUsed: number;
  inviteEmail: string;
  onInviteEmailChange: (value: string) => void;
  onInvite: () => void;
  inviting: boolean;
  onRemove: (member: TeamData['members'][number]) => void;
  onDelete: () => void;
  deleting: boolean;
  onLeave: () => void;
  leaving: boolean;
}

function TeamView(props: TeamViewProps) {
  const { team, isOwner, seatsUsed } = props;
  const pendingInvites = team.invites ?? [];
  const seatsFull = seatsUsed >= team.maxCards;

  return (
    <div className="space-y-6">
      <section className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">{team.name}</h2>
            <p className="text-xs text-zinc-500 mt-1">
              Owner: {team.owner.name} · {seatsUsed} of {team.maxCards} seats used
            </p>
          </div>
          {isOwner ? (
            <Button variant="danger" size="sm" onClick={props.onDelete} isLoading={props.deleting}>
              <Trash2 className="w-4 h-4 mr-2" />
              Delete team
            </Button>
          ) : (
            <Button variant="secondary" size="sm" onClick={props.onLeave} isLoading={props.leaving}>
              <LogOut className="w-4 h-4 mr-2" />
              Leave team
            </Button>
          )}
        </div>
      </section>

      {isOwner && (
        <section className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-xl">
          <h3 className="text-sm font-semibold text-zinc-200 mb-1">Invite a member</h3>
          <p className="text-xs text-zinc-500 mb-4">
            They need a Cardova account and join once they accept from their Team page.
          </p>
          <form
            className="flex flex-col sm:flex-row gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (props.inviteEmail.trim()) props.onInvite();
            }}
          >
            <div className="flex-1">
              <Input
                label="Email"
                type="email"
                value={props.inviteEmail}
                placeholder="colleague@company.com"
                onChange={(e) => props.onInviteEmailChange(e.target.value)}
                disabled={seatsFull}
              />
            </div>
            <Button
              type="submit"
              className="sm:self-end"
              isLoading={props.inviting}
              disabled={seatsFull || !props.inviteEmail.trim()}
            >
              <UserPlus className="w-4 h-4 mr-2" />
              Invite
            </Button>
          </form>
          {seatsFull && (
            <p className="text-xs text-amber-400 mt-3">
              All seats are taken. Remove a member to invite someone new.
            </p>
          )}
        </section>
      )}

      <section className="bg-zinc-900/50 border border-zinc-800 rounded-xl divide-y divide-zinc-800">
        <h3 className="px-6 py-4 text-sm font-semibold text-zinc-200">Members</h3>
        {team.members.map((member) => (
          <div key={member.id} className="px-6 py-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-medium text-zinc-200 truncate">
                {member.name}
                {member.id === team.owner.id && (
                  <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-brass-500/10 text-brass-400">
                    OWNER
                  </span>
                )}
              </p>
              <p className="text-xs text-zinc-500 truncate">{member.email}</p>
              {member.cards.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-1">
                  {member.cards.map((card) => (
                    <a
                      key={card.username}
                      href={publicCardUrl(card.username)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-brass-400 hover:text-brass-300"
                    >
                      /{card.username}
                    </a>
                  ))}
                </div>
              )}
            </div>
            {isOwner && member.id !== team.owner.id && (
              <button
                type="button"
                onClick={() => props.onRemove(member)}
                className="p-2 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                aria-label={`Remove ${member.name}`}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
        {isOwner &&
          pendingInvites.map((invite) => (
            <div
              key={invite.id}
              className="px-6 py-4 flex items-center gap-3 text-sm text-zinc-500"
            >
              <Clock className="w-4 h-4" />
              <span className="truncate">{invite.user.email}</span>
              <span className="text-xs">· invitation pending</span>
            </div>
          ))}
      </section>
    </div>
  );
}

function InviteList(props: {
  invites: TeamInvite[];
  onAccept: (id: string) => void;
  onDecline: (id: string) => void;
  busy: boolean;
}) {
  return (
    <section className="bg-zinc-900/50 border border-brass-500/30 rounded-xl divide-y divide-zinc-800">
      <h2 className="px-6 py-4 text-sm font-semibold text-zinc-200 flex items-center gap-2">
        <Mail className="w-4 h-4 text-brass-400" />
        Team invitations
      </h2>
      {props.invites.map((invite) => (
        <div
          key={invite.id}
          className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-sm text-zinc-300">
            <span className="font-medium text-zinc-100">{invite.ownerName}</span> invited you to
            join <span className="font-medium text-zinc-100">{invite.teamName}</span>
          </p>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => props.onAccept(invite.id)} disabled={props.busy}>
              <Check className="w-4 h-4 mr-1" />
              Accept
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => props.onDecline(invite.id)}
              disabled={props.busy}
            >
              Decline
            </Button>
          </div>
        </div>
      ))}
    </section>
  );
}
