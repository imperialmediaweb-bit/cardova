import { useParams, useSearchParams, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import { Download, Share2 } from 'lucide-react';
import toast from 'react-hot-toast';
import BusinessSections from '../components/public-card/BusinessSections';
import LeadForm from '../components/public-card/LeadForm';
import ProfileHeader from '../components/public-card/ProfileHeader';
import PublicCardMeta from '../components/public-card/PublicCardMeta';
import { getPublicCardTheme } from '../components/public-card/themes';
import { buildVCard } from '../components/public-card/vcard';
import Spinner from '../components/ui/Spinner';
import { publicApi, ClickType } from '../api/public';
import { publicCardKey } from '../api/publicCardKey';
import { publicCardUrl } from '../config/site';
import { downloadBlob } from '../lib/download';

interface PublicCardProps {
  /** When set, the card is resolved by this verified custom domain instead of the URL username. */
  domain?: string;
}

export default function PublicCard({ domain }: PublicCardProps) {
  const params = useParams<{ username: string }>();
  const [searchParams] = useSearchParams();
  // "?src=qr" is embedded in generated QR codes so scans can be told apart from direct visits.
  const src = searchParams.get('src');

  const { data: card, isLoading } = useQuery({
    queryKey: publicCardKey(domain ? { domain } : { username: params.username, src }),
    queryFn: () =>
      (domain ? publicApi.getCardByDomain(domain) : publicApi.getCard(params.username!, src)).then(
        (res) => res.data.data,
      ),
    enabled: !!(domain || params.username),
    retry: false,
  });

  // Clicks are attributed to the card's username, whichever host it was opened on.
  const username = card?.username ?? params.username;
  const track = (type: ClickType, target = '') => {
    if (username) publicApi.trackClick(username, type, target);
  };

  const handleDownloadVCF = () => {
    if (!card) return;
    track('vcard');
    try {
      downloadBlob(buildVCard(card), `${card.username}.vcf`);
    } catch {
      toast.error('Failed to download contact');
    }
  };

  const handleShare = async () => {
    track('share');
    const url = card?.customDomain ? `https://${card.customDomain}` : publicCardUrl(username || '');
    if (navigator.share) {
      try {
        await navigator.share({ title: card?.displayName, url });
      } catch {
        // User cancelled
      }
    } else {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied!');
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!card) {
    return (
      <>
        <Helmet>
          <title>Card Not Found — Cardova</title>
        </Helmet>
        <div className="min-h-screen flex items-center justify-center bg-zinc-950 px-4">
          <div className="text-center">
            <p className="text-6xl font-bold text-zinc-700 mb-4">404</p>
            <h1 className="text-xl font-bold text-zinc-100 mb-2">Card not found</h1>
            <p className="text-zinc-400 mb-6">
              This card doesn't exist or hasn't been published yet.
            </p>
            <Link to="/" className="btn-primary">
              Get your own card
            </Link>
          </div>
        </div>
      </>
    );
  }

  const t = getPublicCardTheme(card.theme);

  return (
    <>
      <PublicCardMeta card={card} />

      <main className={`${t.bg} flex items-center justify-center px-4 py-12`}>
        <div className="w-full max-w-sm">
          <div className={`rounded-2xl p-8 ${t.card}`}>
            <ProfileHeader card={card} theme={t} onTrack={track} />

            {card.cardType === 'business' && (
              <BusinessSections card={card} theme={t} onTrack={track} />
            )}

            {/* Action Buttons */}
            <div className="flex gap-2 mt-6 justify-center">
              <button
                onClick={handleDownloadVCF}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-colors ${t.actionBtn}`}
              >
                <Download className="w-4 h-4" />
                Save Contact
              </button>
              <button
                onClick={handleShare}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-colors ${t.actionBtn}`}
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>
            </div>

            {card.leadFormEnabled && (
              <LeadForm username={card.username} theme={t} color={card.branding?.color} />
            )}

            {/* Powered by Cardova */}
            {card.showBadge && (
              <div className="text-center mt-6">
                <Link to="/" className={`text-xs hover:underline ${t.badge}`}>
                  Powered by Cardova
                </Link>
              </div>
            )}
          </div>

          {/* Get your card CTA */}
          <div className="text-center mt-6">
            <Link
              to="/register"
              className="text-sm text-zinc-400 hover:text-zinc-300 transition-colors"
            >
              Get your free digital card →
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
