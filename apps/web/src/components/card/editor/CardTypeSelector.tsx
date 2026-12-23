import { Building2, User } from 'lucide-react';
import type { CardType } from '../../../api/card';

const CARD_TYPES: { type: CardType; label: string; hint: string; icon: React.ElementType }[] = [
  { type: 'personal', label: 'Personal', hint: 'Individual card', icon: User },
  { type: 'business', label: 'Business', hint: 'Company card', icon: Building2 },
];

interface CardTypeSelectorProps {
  value: CardType;
  onChange: (type: CardType) => void;
}

export default function CardTypeSelector({ value, onChange }: CardTypeSelectorProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {CARD_TYPES.map(({ type, label, hint, icon: Icon }) => {
        const isActive = type === value;
        return (
          <button
            key={type}
            type="button"
            onClick={() => onChange(type)}
            className={`flex items-center gap-3 p-3.5 rounded-xl border-2 transition-all ${
              isActive ? 'border-brass-500 bg-brass-500/5' : 'border-zinc-800 hover:border-zinc-700'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                isActive ? 'bg-brass-500/20 text-brass-400' : 'bg-zinc-800 text-zinc-500'
              }`}
            >
              <Icon className="w-4 h-4" />
            </div>
            <div className="text-left">
              <p
                className={`text-sm font-semibold ${isActive ? 'text-brass-400' : 'text-zinc-400'}`}
              >
                {label}
              </p>
              <p className="text-[11px] text-zinc-500">{hint}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
