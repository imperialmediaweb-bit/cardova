import { Check, Copy, Download, ExternalLink, QrCode, Share2 } from 'lucide-react';
import type { CardData } from '../../api/card';
import { PUBLIC_HOST } from '../../config/site';
import type { CardSharing } from '../../hooks/useCardSharing';

interface CardHeaderProps {
  card: CardData;
  /** Name of the paid plan, shown as a badge. */
  planName: string | null;
  sharing: CardSharing;
}

/** Card name and public address, with the share and download buttons. */
export default function CardHeader({ card, planName, sharing }: CardHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-6">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h1 className="text-xl lg:text-2xl font-bold text-zinc-100 truncate">
            {card.displayName || 'Your Card'}
          </h1>
          {planName && (
            <span className="px-2 py-0.5 text-[10px] font-bold bg-brass-500/20 text-brass-400 border border-brass-500/30 rounded-full flex-shrink-0">
              {planName.toUpperCase()}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-1">
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg">
            <span className="text-xs text-zinc-500">{PUBLIC_HOST}/</span>
            <span className="text-xs text-zinc-200 font-medium">{card.username}</span>
          </div>
          <button
            onClick={sharing.copyLink}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
            title="Copy link"
          >
            {sharing.copied ? (
              <Check className="w-4 h-4 text-green-400" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
          <a
            href={`/${card.username}`}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
            title="View card"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          onClick={sharing.share}
          className="flex items-center gap-2 px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-sm text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 transition-colors"
        >
          <Share2 className="w-4 h-4" />
          <span className="hidden sm:inline">Share</span>
        </button>
        <button
          onClick={sharing.downloadQR}
          disabled={sharing.downloading === 'qr'}
          className="flex items-center gap-2 px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-sm text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <QrCode className={`w-4 h-4 ${sharing.downloading === 'qr' ? 'animate-pulse' : ''}`} />
          <span className="hidden sm:inline">QR</span>
        </button>
        <button
          onClick={sharing.downloadVCF}
          disabled={sharing.downloading === 'vcf'}
          className="flex items-center gap-2 px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-sm text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download className={`w-4 h-4 ${sharing.downloading === 'vcf' ? 'animate-pulse' : ''}`} />
          <span className="hidden sm:inline">vCard</span>
        </button>
      </div>
    </div>
  );
}
