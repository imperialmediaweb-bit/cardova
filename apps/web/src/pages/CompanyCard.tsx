import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { analyticsApi } from '../api/analytics';
import { cardApi, type CardData } from '../api/card';
import AnalyticsPanel from '../components/dashboard/AnalyticsPanel';
import CardHeader from '../components/dashboard/CardHeader';
import EditorPanel from '../components/dashboard/EditorPanel';
import Navbar from '../components/layout/Navbar';
import Spinner from '../components/ui/Spinner';
import { useCardSharing } from '../hooks/useCardSharing';

function CardWorkspace({ saved }: { saved: CardData }) {
  const queryClient = useQueryClient();
  const [card, setCard] = useState(saved);
  const sharing = useCardSharing(card);
  const { data: analytics, isLoading } = useQuery({
    queryKey: ['analytics', saved.id],
    queryFn: () => analyticsApi.getViews(saved.id).then((res) => res.data.data),
    enabled: saved.access?.analytics !== false,
  });

  return (
    <>
      <CardHeader card={card} planName={null} sharing={sharing} />
      <EditorPanel
        card={card}
        showBadge={false}
        onChange={setCard}
        onSaved={() => queryClient.invalidateQueries({ queryKey: ['company'] })}
      />
      {saved.access?.analytics !== false && (
        <div className="mt-8">
          <h2 className="mb-4 text-base font-semibold text-zinc-100">Analytics</h2>
          <AnalyticsPanel
            analytics={analytics}
            viewsLast30={analytics?.views.reduce((sum, v) => sum + v.count, 0) ?? 0}
            isLoading={isLoading}
            onShare={sharing.share}
          />
        </div>
      )}
    </>
  );
}

/** Full editor for one company card, opened by whoever manages it. */
export default function CompanyCard() {
  const { cardId = '' } = useParams();
  const { data: card, isError } = useQuery({
    queryKey: ['company-card', cardId],
    queryFn: () => cardApi.getCard(cardId).then((res) => res.data.data),
    // Refetching would overwrite what is being typed.
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });

  return (
    <>
      <Helmet>
        <title>Company card — Cardova</title>
      </Helmet>
      <Navbar />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Link
          to="/company?tab=cards"
          className="inline-flex items-center gap-2 mb-5 text-sm text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="w-4 h-4" />
          Company cards
        </Link>
        {isError && <p className="text-sm text-zinc-400">This card was not found.</p>}
        {!card && !isError && <Spinner size="lg" className="py-16" />}
        {card && <CardWorkspace key={card.id} saved={card} />}
      </div>
    </>
  );
}
