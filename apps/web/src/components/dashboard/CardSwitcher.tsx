import { Link } from 'react-router-dom';
import { CreditCard, Crown, Plus, Trash2 } from 'lucide-react';
import type { CardData } from '../../api/card';

interface CardSwitcherProps {
  cards: CardData[];
  activeCardId: string | undefined;
  /** Name being typed in the editor, shown before it is saved. */
  activeName: string | undefined;
  isPro: boolean;
  creating: boolean;
  deletingCardId: string | null;
  onSelect: (cardId: string) => void;
  onCreate: () => void;
  onDelete: (cardId: string) => void;
}

/** Row of the user's cards, with the button that adds another one. */
export default function CardSwitcher({
  cards,
  activeCardId,
  activeName,
  isPro,
  creating,
  deletingCardId,
  onSelect,
  onCreate,
  onDelete,
}: CardSwitcherProps) {
  const cardLimit = isPro ? 10 : 1;
  const cardCount = cards.length;
  const canCreateMore = cardCount < cardLimit;

  return (
    <div className="flex items-center gap-3 mb-5">
      <div className="flex-1 min-w-0 flex items-center gap-2 overflow-x-auto pb-1">
        {cards.map((card) => {
          const isActive = card.id === activeCardId;
          const label =
            (isActive ? activeName : card.displayName) || card.username || 'Untitled card';
          return (
            <div
              key={card.id}
              className={`group flex items-center gap-1 flex-shrink-0 pl-3 pr-1.5 py-1.5 rounded-xl border transition-all ${
                isActive
                  ? 'bg-brass-500/10 border-brass-500/50'
                  : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelect(card.id)}
                className={`flex items-center gap-2 min-w-0 py-1 text-sm font-medium transition-colors ${
                  isActive ? 'text-brass-300' : 'text-zinc-400 hover:text-zinc-200'
                }`}
                title={label}
              >
                <CreditCard className="w-3.5 h-3.5 flex-shrink-0 opacity-70" />
                <span className="truncate max-w-[9rem]">{label}</span>
              </button>
              {cardCount > 1 && (
                <button
                  type="button"
                  onClick={() => onDelete(card.id)}
                  disabled={deletingCardId === card.id}
                  className="p-1 rounded-lg text-zinc-600 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-red-400 hover:bg-red-500/10 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Delete card"
                >
                  <Trash2
                    className={`w-3.5 h-3.5 ${deletingCardId === card.id ? 'animate-pulse' : ''}`}
                  />
                </button>
              )}
            </div>
          );
        })}

        {canCreateMore ? (
          <button
            type="button"
            onClick={onCreate}
            disabled={creating}
            className="flex items-center gap-1.5 flex-shrink-0 px-3 py-2.5 rounded-xl border border-dashed border-zinc-700 text-sm font-medium text-zinc-400 hover:border-brass-500/50 hover:text-brass-300 hover:bg-brass-500/5 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className={`w-3.5 h-3.5 ${creating ? 'animate-pulse' : ''}`} />
            New Card
          </button>
        ) : isPro ? (
          <span
            className="flex items-center gap-1.5 flex-shrink-0 px-3 py-2.5 rounded-xl border border-dashed border-zinc-800 text-sm font-medium text-zinc-600 cursor-not-allowed"
            title={`You've reached the maximum of ${cardLimit} cards`}
          >
            <Plus className="w-3.5 h-3.5" />
            Limit reached
          </span>
        ) : (
          <Link
            to="/billing"
            className="flex items-center gap-1.5 flex-shrink-0 px-3 py-2.5 rounded-xl border border-dashed border-brass-500/40 text-sm font-medium text-brass-300 hover:bg-brass-500/10 transition-all"
            title="Pro accounts can create up to 10 cards"
          >
            <Crown className="w-3.5 h-3.5" />
            Upgrade for more cards
          </Link>
        )}
      </div>
      <span className="hidden sm:block flex-shrink-0 text-xs text-zinc-600">
        {cardCount}/{cardLimit} cards
      </span>
    </div>
  );
}
