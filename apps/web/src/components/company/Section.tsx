interface SectionProps {
  title: string;
  hint?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

/** Framed block used across the company pages. */
export default function Section({ title, hint, action, children }: SectionProps) {
  return (
    <section className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-5 lg:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-zinc-100">{title}</h2>
          {hint && <p className="text-xs text-zinc-500 mt-1">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function EmptyNote({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-sm text-center text-zinc-500">{children}</p>;
}

export function Tag({
  tone = 'plain',
  children,
}: {
  tone?: 'plain' | 'brass' | 'warn';
  children: React.ReactNode;
}) {
  const tones = {
    plain: 'bg-zinc-800 text-zinc-400',
    brass: 'bg-brass-500/10 text-brass-400',
    warn: 'bg-amber-500/10 text-amber-400',
  };
  return (
    <span
      className={`inline-block text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
