import { useQuery } from '@tanstack/react-query';
import { Check, Mail } from 'lucide-react';
import { companyApi } from '../../api/company';
import { useCompanyAction } from '../../hooks/useCompany';
import Button from '../ui/Button';

/** Invitations from companies that are waiting for an answer. */
export default function MyInvites() {
  const { data: invites } = useQuery({
    queryKey: ['company', 'my-invites'],
    queryFn: companyApi.listMyInvites,
  });
  const accept = useCompanyAction({
    run: companyApi.acceptMyInvite,
    success: (result) => result.message,
  });
  const decline = useCompanyAction({
    run: companyApi.declineMyInvite,
    success: 'Invitation declined',
  });
  const busy = accept.isPending || decline.isPending;
  if (!invites?.length) return null;

  return (
    <section className="bg-zinc-900/50 border border-brass-500/30 rounded-2xl divide-y divide-zinc-800">
      <h2 className="px-6 py-4 text-sm font-semibold text-zinc-200 flex items-center gap-2">
        <Mail className="w-4 h-4 text-brass-400" />
        Company invitations
      </h2>
      {invites.map((invite) => (
        <div
          key={invite.id}
          className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-sm text-zinc-300">
            <span className="font-medium text-zinc-100">{invite.ownerName}</span> invited you to
            join <span className="font-medium text-zinc-100">{invite.companyName}</span>
          </p>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => accept.mutate(invite.id)} disabled={busy}>
              <Check className="w-4 h-4 mr-1" />
              Accept
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => decline.mutate(invite.id)}
              disabled={busy}
            >
              Decline
            </Button>
          </div>
        </div>
      ))}
    </section>
  );
}
