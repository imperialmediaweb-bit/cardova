import { useState } from 'react';
import { Sparkles, Wand2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { aiApi } from '../../../api/ai';
import { getErrorMessage } from '../../../api/errors';
import { hasFeature } from '../../../lib/plan';
import { useAuthStore } from '../../../stores/authStore';

interface BioFieldProps {
  value: string;
  isBusiness: boolean;
  onChange: (bio: string) => void;
  /** Opens the template / AI bio modal. */
  onGenerate: () => void;
}

/** Bio text area with its AI shortcuts. */
export default function BioField({ value, isBusiness, onChange, onGenerate }: BioFieldProps) {
  const { user } = useAuthStore();
  const canImprove = hasFeature(user, 'bio_improve');
  const [improving, setImproving] = useState(false);

  const handleImproveBio = async () => {
    if (!canImprove) {
      toast('Upgrade your plan for AI bio improvement', { icon: '👑' });
      return;
    }
    if (!value?.trim()) {
      toast.error('Write a bio first, then improve it with AI');
      return;
    }
    setImproving(true);
    try {
      const res = await aiApi.improveBio({ bio: value });
      onChange(res.data.data.bio);
      toast.success('Bio improved!');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to improve bio'));
    } finally {
      setImproving(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-zinc-300">
          {isBusiness ? 'About' : 'Bio'}
        </label>
        <div className="flex items-center gap-2">
          {value?.trim() && (
            <button
              type="button"
              onClick={handleImproveBio}
              disabled={improving}
              className="flex items-center gap-1 text-xs text-brass-300 hover:text-brass-200 font-medium disabled:opacity-50"
            >
              <Wand2 className={`w-3 h-3 ${improving ? 'animate-spin' : ''}`} />
              {improving ? 'Improving...' : 'Improve'}
              {!canImprove && <span className="text-[10px] text-zinc-600">Upgrade</span>}
            </button>
          )}
          <button
            type="button"
            onClick={onGenerate}
            className="flex items-center gap-1 text-xs text-brass-400 hover:text-brass-300 font-medium"
          >
            <Sparkles className="w-3 h-3" />
            Generate
          </button>
        </div>
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={
          isBusiness ? 'Tell people about your business...' : 'Tell people about yourself...'
        }
        rows={3}
        maxLength={500}
        className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-brass-500 focus:border-transparent transition-colors resize-none text-sm"
      />
      <p className="text-[11px] text-zinc-600 text-right">{value?.length || 0}/500</p>
    </div>
  );
}
