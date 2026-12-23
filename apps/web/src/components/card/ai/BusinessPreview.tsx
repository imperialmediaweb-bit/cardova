import { CheckCircle } from 'lucide-react';
import type { BusinessContent } from './businessContent';

/** What the AI came up with, before it is applied to the card. */
export default function BusinessPreview({ content }: { content: BusinessContent }) {
  const { bio, services, businessHours, customLinks } = content;

  return (
    <div className="space-y-3 p-4 bg-zinc-800/50 rounded-xl border border-zinc-700">
      <div className="flex items-center gap-2 text-sm font-medium text-green-400">
        <CheckCircle className="w-4 h-4" />
        Generated successfully!
      </div>

      {bio && (
        <div>
          <p className="text-xs text-zinc-500 uppercase tracking-wider mb-1">Bio</p>
          <p className="text-sm text-zinc-300 leading-relaxed">{bio}</p>
        </div>
      )}

      {!!services?.length && (
        <div>
          <p className="text-xs text-zinc-500 uppercase tracking-wider mb-1">
            Services ({services.length})
          </p>
          <div className="space-y-1">
            {services.map((s) => (
              <div key={s.id} className="flex items-center justify-between text-sm">
                <span className="text-zinc-300">{s.name}</span>
                {s.price && <span className="text-zinc-500">{s.price}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {!!businessHours?.length && (
        <div>
          <p className="text-xs text-zinc-500 uppercase tracking-wider mb-1">Business Hours</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs">
            {businessHours.map((h) => (
              <div key={h.day} className="flex justify-between text-zinc-400">
                <span>{h.day.slice(0, 3)}</span>
                <span>{h.closed ? 'Closed' : `${h.open}-${h.close}`}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {!!customLinks?.length && (
        <div>
          <p className="text-xs text-zinc-500 uppercase tracking-wider mb-1">
            Links ({customLinks.length})
          </p>
          {customLinks.map((l) => (
            <p key={l.id} className="text-sm text-zinc-300">
              {l.title}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
