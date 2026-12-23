import { Sparkles } from 'lucide-react';
import Input from '../../ui/Input';
import Button from '../../ui/Button';
import type { AIProvider } from '../../../api/ai';
import ProviderPicker, { providerName } from './ProviderPicker';
import type { BioGenerator, BioTone } from './useBioGenerator';

const TONES: { value: BioTone; label: string; desc: string }[] = [
  { value: 'professional', label: 'Professional', desc: 'Polished & formal' },
  { value: 'friendly', label: 'Friendly', desc: 'Warm & approachable' },
  { value: 'creative', label: 'Creative', desc: 'Bold & unique' },
];

interface BioGeneratorTabProps {
  generator: BioGenerator;
  providers: AIProvider[];
  onUse: () => void;
}

/** Describe yourself in a few words and let the AI write the bio. */
export default function BioGeneratorTab({ generator, providers, onUse }: BioGeneratorTabProps) {
  return (
    <div className="space-y-4">
      <ProviderPicker
        available={providers}
        value={generator.provider}
        onChange={generator.setProvider}
      />

      <Input
        label="Job Title"
        value={generator.jobTitle}
        onChange={(e) => generator.setJobTitle(e.target.value)}
        placeholder="e.g. Senior Product Designer"
      />
      <Input
        label="Company"
        value={generator.company}
        onChange={(e) => generator.setCompany(e.target.value)}
        placeholder="e.g. Stripe"
      />
      <Input
        label="Keywords (comma-separated)"
        value={generator.keywords}
        onChange={(e) => generator.setKeywords(e.target.value)}
        placeholder="e.g. design systems, accessibility, user research"
        helperText="Add 1-5 keywords that describe your expertise"
      />

      {/* Tone Selector */}
      <div className="space-y-1.5">
        <label className="block text-sm font-medium text-zinc-300">Tone</label>
        <div className="grid grid-cols-3 gap-2">
          {TONES.map((t) => (
            <button
              key={t.value}
              onClick={() => generator.setTone(t.value)}
              className={`p-2 rounded-lg border text-center transition-all ${
                generator.tone === t.value
                  ? 'border-brass-500 bg-brass-500/10 ring-1 ring-brass-500/20'
                  : 'border-zinc-700 hover:border-zinc-600'
              }`}
            >
              <p
                className={`text-xs font-medium ${generator.tone === t.value ? 'text-brass-400' : 'text-zinc-300'}`}
              >
                {t.label}
              </p>
              <p className="text-[10px] text-zinc-500 mt-0.5">{t.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {generator.bio && (
        <div className="p-4 bg-zinc-800 rounded-lg border border-zinc-700">
          <p className="text-sm text-zinc-300 leading-relaxed">{generator.bio}</p>
        </div>
      )}

      <div className="flex gap-3 pt-2">
        {generator.bio ? (
          <>
            <Button onClick={onUse} className="flex-1">
              Use this bio
            </Button>
            <Button variant="secondary" onClick={generator.generate} isLoading={generator.loading}>
              Regenerate
            </Button>
          </>
        ) : (
          <Button onClick={generator.generate} isLoading={generator.loading} className="w-full">
            <Sparkles className="w-4 h-4 mr-2" />
            Generate with {providerName(generator.provider)}
          </Button>
        )}
      </div>
    </div>
  );
}
