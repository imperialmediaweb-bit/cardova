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
          ? `We emailed the invitation to ${invite.email}. You can also share this link with them:`
          : `Share this link with ${invite.email}. No email was sent.`}
      </p>
      <p className="mt-3 p-3 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-300 break-all">
        {link}
      </p>
      <p className="mt-2 text-xs text-zinc-500">
        It works for 14 days, only for this person. Creating a new link turns this one off.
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
