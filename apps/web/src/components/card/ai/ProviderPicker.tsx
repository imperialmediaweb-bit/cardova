import type { AIProvider } from '../../../api/ai';

const PROVIDERS: Record<AIProvider, { name: string; color: string }> = {
  openai: { name: 'GPT-4o', color: 'text-green-400 border-green-500 bg-green-500/10' },
  claude: { name: 'Claude', color: 'text-orange-400 border-orange-500 bg-orange-500/10' },
  gemini: { name: 'Gemini', color: 'text-blue-400 border-blue-500 bg-blue-500/10' },
};

export const providerName = (provider: AIProvider) => PROVIDERS[provider].name;

interface ProviderPickerProps {
  available: AIProvider[];
  value: AIProvider;
  onChange: (provider: AIProvider) => void;
}

/** Choice of AI model, shown only when the server has keys for more than one. */
export default function ProviderPicker({ available, value, onChange }: ProviderPickerProps) {
  if (available.length < 2) return null;

  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-zinc-300">AI Model</label>
      <div className="flex gap-2">
        {available.map((provider) => (
          <button
            key={provider}
            onClick={() => onChange(provider)}
            className={`flex-1 px-3 py-2 rounded-lg border text-center text-xs font-semibold transition-all ${
              value === provider
                ? PROVIDERS[provider].color + ' ring-1 ring-current/20'
                : 'border-zinc-700 text-zinc-400 hover:border-zinc-600'
            }`}
          >
            {PROVIDERS[provider].name}
          </button>
        ))}
      </div>
    </div>
  );
}
