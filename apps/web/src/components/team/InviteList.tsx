import { Check, Mail } from 'lucide-react';
import type { TeamInvite } from '../../api/team';
import Button from '../ui/Button';

interface InviteListProps {
  invites: TeamInvite[];
  onAccept: (id: string) => void;
  onDecline: (id: string) => void;
  busy: boolean;
}

/** Invitations from other teams that are waiting for an answer. */
export default function InviteList(props: InviteListProps) {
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
