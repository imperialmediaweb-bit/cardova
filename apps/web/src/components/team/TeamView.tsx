import { Clock, LogOut, Trash2, UserPlus, X } from 'lucide-react';
import type { Team, TeamMember } from '../../api/team';
import { publicCardUrl } from '../../config/site';
import Button from '../ui/Button';
import Input from '../ui/Input';

interface TeamViewProps {
  team: Team;
  isOwner: boolean;
  seatsUsed: number;
  inviteEmail: string;
  onInviteEmailChange: (value: string) => void;
  onInvite: () => void;
  inviting: boolean;
  onRemove: (member: TeamMember) => void;
  onDelete: () => void;
  deleting: boolean;
  onLeave: () => void;
  leaving: boolean;
}

/** The team's members and, for its owner, the invitation form. */
export default function TeamView(props: TeamViewProps) {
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
