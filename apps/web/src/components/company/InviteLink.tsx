import { Copy } from 'lucide-react';
import toast from 'react-hot-toast';
import type { InviteResult } from '../../api/company';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

/** The join link, shown once: only a fingerprint of it is stored. */
export default function InviteLink({
  result,
  onClose,
}: {
  result: InviteResult | null;
  onClose: () => void;
}) {
  if (!result) return null;
  const { invite, link, emailed } = result;
  return (
    <Modal isOpen onClose={onClose} title="Invitation ready">
      <p className="text-sm text-zinc-300">
        {emailed
          ? `We emailed ${invite.email} a personal link that lets them join right away.`
          : `Share this link with ${invite.email}. No email was sent.`}
      </p>
      {emailed && (
        <p className="mt-2 text-sm text-zinc-400">
          The link below is a second one, for you to send yourself. It looks different and works
          too, but whoever creates an account with it confirms their email first.
        </p>
      )}
      <p className="mt-3 p-3 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-300 break-all">
        {link}
      </p>
      <p className="mt-2 text-xs text-zinc-500">
        {emailed ? 'Both links work' : 'It works'} for 14 days, only for this person. Creating a new
        link turns {emailed ? 'both' : 'this one'} off.
      </p>
      <Button
        className="w-full mt-4"
        onClick={async () => {
          await navigator.clipboard.writeText(link);
          toast.success('Link copied');
        }}
      >
        <Copy className="w-4 h-4 mr-2" />
        Copy link
      </Button>
    </Modal>
  );
}
