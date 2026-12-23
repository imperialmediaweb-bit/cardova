import { useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { cardApi, CardData } from '../../../api/card';
import { getErrorMessage } from '../../../api/errors';
import { PUBLIC_HOST } from '../../../config/site';
import { hasFeature } from '../../../lib/plan';
import { useAuthStore } from '../../../stores/authStore';
import Button from '../../ui/Button';
import type { SavedCardFields, UpdateField } from './types';

interface CustomDomainFieldProps {
  form: CardData;
  updateField: UpdateField;
  /** Replaces several fields at once. */
  onApply: (form: CardData) => void;
  onSaved?: (saved: SavedCardFields) => void;
}

/** The customer's own domain, with a button that checks its DNS record. */
export default function CustomDomainField({
  form,
  updateField,
  onApply,
  onSaved,
}: CustomDomainFieldProps) {
  const { user } = useAuthStore();
  const [verifyingDomain, setVerifyingDomain] = useState(false);

  const handleVerifyDomain = async () => {
    if (!form.customDomain) return;
    setVerifyingDomain(true);
    try {
      // Persist the domain as typed first, so the check runs against what the user sees.
      const saved = await cardApi.updateCard(form.id, { customDomain: form.customDomain });
      onSaved?.({
        id: form.id,
        customDomain: saved.data.data.customDomain,
        domainVerified: saved.data.data.domainVerified,
      });
      const res = await cardApi.verifyDomain(form.id);
      const { verified, message, customDomain } = res.data.data;
      // Apply both fields in one update — two updateField calls would each start from the same stale form.
      const next = {
        ...form,
        domainVerified: verified,
        customDomain: customDomain ?? form.customDomain,
      };
      onApply(next);
      onSaved?.({ id: form.id, domainVerified: verified, customDomain: next.customDomain });
      verified
        ? toast.success(message, { duration: 6000 })
        : toast.error(message, { duration: 8000 });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not verify domain'));
    } finally {
      setVerifyingDomain(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-zinc-300">Custom Domain</label>
        {form.customDomain &&
          (form.domainVerified ? (
            <span className="flex items-center gap-1 text-[11px] font-medium text-green-400">
              <CheckCircle2 className="w-3.5 h-3.5" /> Verified
            </span>
          ) : (
            <span className="flex items-center gap-1 text-[11px] font-medium text-amber-400">
              <AlertCircle className="w-3.5 h-3.5" /> Not verified
            </span>
          ))}
      </div>
      <div className="flex gap-2">
        <input
          type="text"
          value={form.customDomain || ''}
          onChange={(e) => updateField('customDomain', e.target.value || null)}
          placeholder="cards.yourbusiness.com"
          className="flex-1 min-w-0 px-3.5 py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-brass-500 focus:border-transparent transition-colors text-sm"
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={handleVerifyDomain}
          isLoading={verifyingDomain}
          disabled={!form.customDomain || verifyingDomain}
          title="Save the domain and check its DNS now"
        >
          Verify DNS
        </Button>
      </div>
      <p className="text-[11px] text-zinc-500">
        Add a <span className="font-mono text-zinc-400">CNAME</span> record for your domain pointing
        to <span className="font-mono text-zinc-400">{PUBLIC_HOST}</span>, then click Verify DNS.
        Once verified, opening your domain shows this card.
        {!hasFeature(user, 'custom_domain') && (
          <span className="text-brass-400"> Not in your plan.</span>
        )}
      </p>
    </div>
  );
}
