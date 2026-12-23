import { ExternalLink } from 'lucide-react';
import type { CardData } from '../../api/card';
import CardEditor from '../card/CardEditor';
import CardPreview from '../card/CardPreview';
import type { SavedCardFields } from '../card/editor/types';

interface EditorPanelProps {
  card: CardData;
  showBadge: boolean;
  onChange: (card: CardData) => void;
  onSaved: (saved: SavedCardFields) => void;
}

/** Card editor on the left, live preview on the right. */
export default function EditorPanel({ card, showBadge, onChange, onSaved }: EditorPanelProps) {
  const company = card.companyWorkspace;
  const branding = company?.applyBranding
    ? { name: company.name, logoUrl: company.logoUrl, color: company.primaryColor }
    : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 lg:gap-8">
      {/* Left: Editor (3 cols) */}
      <div className="lg:col-span-3">
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-5 lg:p-6">
          <CardEditor key={card.id} card={card} onChange={onChange} onSaved={onSaved} />
        </div>
      </div>

      {/* Right: Preview (2 cols) */}
      <div className="lg:col-span-2 lg:sticky lg:top-24 lg:self-start">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-medium text-zinc-400">Live Preview</p>
          <a
            href={`/${card.username}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs text-brass-400 hover:text-brass-300 font-medium transition-colors"
          >
            Open full page
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
        <div className="border border-zinc-800 rounded-2xl overflow-hidden">
          <CardPreview
            displayName={card.displayName}
            title={card.title}
            company={branding?.name ?? card.company}
            location={card.location}
            bio={card.bio}
            avatarUrl={card.avatarUrl}
            theme={company?.cardTheme ?? card.theme}
            socialLinks={card.socialLinks}
            showBadge={showBadge}
            cardType={card.cardType}
            services={card.services}
            customLinks={card.customLinks}
            businessHours={card.businessHours}
            gallery={card.gallery}
            branding={branding}
          />
        </div>
      </div>
    </div>
  );
}
