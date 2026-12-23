import type { BillingInterval } from '../../lib/plan';

const OPTIONS: { id: BillingInterval; label: string }[] = [
  { id: 'month', label: 'Monthly' },
  { id: 'year', label: 'Yearly' },
];

interface IntervalToggleProps {
  value: BillingInterval;
  onChange: (interval: BillingInterval) => void;
}

/** Monthly or yearly prices. */
export default function IntervalToggle({ value, onChange }: IntervalToggleProps) {
  return (
    <div
      role="group"
      aria-label="Billing period"
      className="inline-flex gap-1 p-1 bg-zinc-900 rounded-xl border border-zinc-800"
    >
      {OPTIONS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={`px-5 py-2 rounded-lg text-sm font-medium transition-colors ${
            value === id ? 'bg-brass-400 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
