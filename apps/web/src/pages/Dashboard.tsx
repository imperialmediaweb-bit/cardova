import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, CreditCard, LayoutDashboard, Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import type { SavedCardFields } from '../components/card/editor/types';
import AnalyticsPanel from '../components/dashboard/AnalyticsPanel';
import CardHeader from '../components/dashboard/CardHeader';
import CardSwitcher from '../components/dashboard/CardSwitcher';
import EditorPanel from '../components/dashboard/EditorPanel';
import StatsBar from '../components/dashboard/StatsBar';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import Spinner from '../components/ui/Spinner';
import { analyticsApi } from '../api/analytics';
import { cardApi, CardData, CardList } from '../api/card';
import { getErrorMessage } from '../api/errors';
import { authApi } from '../api/auth';
import { FREE_PLAN_ID, hasFeature, isPaid } from '../lib/plan';
import { useCardSharing } from '../hooks/useCardSharing';
import { useAuthStore } from '../stores/authStore';

type Tab = 'editor' | 'analytics';

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: 'editor', label: 'Editor', icon: LayoutDashboard },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
];

export default function Dashboard() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user, updateUser } = useAuthStore();
  const [activeTab, setActiveTab] = useState<Tab>('editor');
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [cardForm, setCardForm] = useState<CardData | null>(null);
  const [showWelcome, setShowWelcome] = useState(true);
  const [creatingCard, setCreatingCard] = useState(false);
  const [deletingCardId, setDeletingCardId] = useState<string | null>(null);

  const {
    data: cardList,
    isLoading: cardsLoading,
    error: cardsError,
  } = useQuery({
    queryKey: ['cards'],
    queryFn: () => cardApi.listCards().then((res) => res.data),
  });
  const cards = cardList?.data;

  const canSeeAnalytics = cards?.find((c) => c.id === activeCardId)?.access?.analytics !== false;
  const { data: analyticsData, isLoading: analyticsLoading } = useQuery({
    queryKey: ['analytics', activeCardId],
    queryFn: () => analyticsApi.getViews(activeCardId ?? undefined).then((res) => res.data.data),
    // Wait for a card to be selected; a brand-new account has none yet and would 404.
    enabled: !!activeCardId && canSeeAnalytics,
  });

  // Pick the first card once cards load, and recover if the active card disappears.
  useEffect(() => {
    if (!cards?.length) return;
    if (!activeCardId || !cards.some((c) => c.id === activeCardId)) {
      setActiveCardId(cards[0].id);
    }
  }, [cards, activeCardId]);

  const activeCard = cards?.find((c) => c.id === activeCardId) ?? cards?.[0];

  // Load the active card into the editor form whenever the selection changes,
  // without clobbering unsaved edits when the cards list refetches.
  const loadedCardIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (activeCard && loadedCardIdRef.current !== activeCard.id) {
      loadedCardIdRef.current = activeCard.id;
      setCardForm(activeCard);
    }
  }, [activeCard]);

  // Back from checkout. Stripe confirms the payment moments later, so check a few times.
  useEffect(() => {
    if (searchParams.get('upgraded') !== 'true') return;
    window.history.replaceState({}, '', '/dashboard');
    toast.success('Payment received. Setting up your plan…');
    let attempts = 0;
    const timer = setInterval(async () => {
      attempts += 1;
      const account = (await authApi.getMe().catch(() => null))?.data.data;
      if (account && account.plan.id !== FREE_PLAN_ID) {
        updateUser(account);
        queryClient.invalidateQueries({ queryKey: ['cards'] });
        toast.success(`You're on ${account.plan.name} now!`);
        clearInterval(timer);
      } else if (attempts >= 10) {
        clearInterval(timer);
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [searchParams, updateUser, queryClient]);

  // Keep the cached card list in step with what the server has persisted, so
  // switching away and back never reloads pre-save data into the editor.
  const handleCardSaved = (saved: SavedCardFields) => {
    queryClient.setQueryData<CardList>(
      ['cards'],
      (old) =>
        old && { ...old, data: old.data.map((c) => (c.id === saved.id ? { ...c, ...saved } : c)) },
    );
  };

  const handleCreateCard = async () => {
    const name = window.prompt('Name for the new card (e.g. your name or business):', '');
    if (name === null) return;
    setCreatingCard(true);
    try {
      const res = await cardApi.createCard(name.trim() || `Card ${(cards?.length || 0) + 1}`);
      const created = res.data.data;
      await queryClient.invalidateQueries({ queryKey: ['cards'] });
      setActiveCardId(created.id);
      toast.success('New card created!');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create card'));
      queryClient.invalidateQueries({ queryKey: ['cards'] });
    } finally {
      setCreatingCard(false);
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    if (!window.confirm('Delete this card? This cannot be undone.')) return;
    setDeletingCardId(cardId);
    try {
      await cardApi.deleteCard(cardId);
      const remaining = (cards || []).filter((c) => c.id !== cardId);
      await queryClient.invalidateQueries({ queryKey: ['cards'] });
      if (activeCardId === cardId) {
        setActiveCardId(remaining[0]?.id ?? null);
      }
      toast.success('Card deleted');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete card'));
      queryClient.invalidateQueries({ queryKey: ['cards'] });
    } finally {
      setDeletingCardId(null);
    }
  };

  // What the editor is showing: the unsaved form once loaded, otherwise the saved card.
  const displayCard = cardForm && cardForm.id === activeCard?.id ? cardForm : activeCard;
  const sharing = useCardSharing(displayCard);

  if (cardsLoading) {
    return (
      <>
        <Navbar />
        <div className="flex items-center justify-center min-h-[calc(100vh-4rem)]">
          <Spinner size="lg" />
        </div>
      </>
    );
  }

  if (cardsError) {
    return (
      <>
        <Navbar />
        <div className="flex items-center justify-center min-h-[calc(100vh-4rem)] px-4">
          <div className="text-center">
            <p className="text-zinc-400 mb-4">Failed to load your cards. Please try again.</p>
            <Button onClick={() => window.location.reload()}>Reload</Button>
          </div>
        </div>
      </>
    );
  }

  if (cards && cards.length === 0) {
    return (
      <>
        <Helmet>
          <title>Dashboard — Cardova</title>
        </Helmet>
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-12 text-center">
            <CreditCard className="w-10 h-10 text-zinc-700 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-zinc-300 mb-2">No cards yet</h3>
            <p className="text-sm text-zinc-500 mb-6 max-w-sm mx-auto">
              Create your first card to start sharing your profile.
            </p>
            <Button onClick={handleCreateCard} isLoading={creatingCard} size="sm">
              <Plus className="w-4 h-4 mr-2" />
              New Card
            </Button>
          </div>
        </div>
      </>
    );
  }

  const tab = canSeeAnalytics ? activeTab : 'editor';
  // A company card shows the badge or not by the company's own plan, which its owner manages.
  const showBadge = !displayCard?.companyWorkspace && !hasFeature(user, 'no_badge');
  const hiddenCards = cards?.filter((c) => c.overLimit && c.access?.manage !== false).length ?? 0;
  const viewsLast30 = analyticsData?.views?.reduce((sum, v) => sum + v.count, 0) || 0;

  return (
    <>
      <Helmet>
        <title>Dashboard — Cardova</title>
      </Helmet>
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {cards && (
          <CardSwitcher
            cards={cards}
            slotsUsed={cardList?.slotsUsed ?? cards.length}
            activeCardId={activeCard?.id}
            activeName={displayCard?.displayName}
            cardLimit={user ? user.plan.cardLimit : 1}
            creating={creatingCard}
            deletingCardId={deletingCardId}
            onSelect={setActiveCardId}
            onCreate={handleCreateCard}
            onDelete={handleDeleteCard}
          />
        )}

        {hiddenCards > 0 && (
          <p className="mb-5 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl text-sm text-amber-200">
            {hiddenCards === 1 ? '1 card is' : `${hiddenCards} cards are`} hidden from the public
            because your plan includes fewer cards.{' '}
            <Link to="/billing" className="underline">
              See plans
            </Link>
          </p>
        )}

        {displayCard && (
          <div className="mb-6 lg:mb-8">
            <CardHeader
              card={displayCard}
              planName={isPaid(user) && user ? user.plan.name : null}
              sharing={sharing}
            />
            {canSeeAnalytics && (
              <StatsBar
                analytics={analyticsData}
                viewsLast30={viewsLast30}
                unlimitedAi={hasFeature(user, 'unlimited_ai')}
                showUpgrade={!isPaid(user)}
              />
            )}
          </div>
        )}

        {/* Welcome / Onboarding Banner */}
        {showWelcome &&
          displayCard &&
          displayCard.access?.edit !== false &&
          !displayCard.bio &&
          Object.keys(displayCard.socialLinks || {}).length === 0 && (
            <div className="flex items-start gap-3 mb-6 p-4 bg-gradient-to-br from-brass-500/10 to-brass-500/[0.03] border border-brass-500/30 rounded-xl">
              <p className="flex-1 text-sm text-brass-200">
                Welcome! Get started: add your bio, pick a theme, add social links, then share your
                card.
              </p>
              <button
                onClick={() => setShowWelcome(false)}
                className="p-1 rounded-lg text-brass-300/70 hover:text-brass-200 hover:bg-brass-500/10 transition-colors flex-shrink-0"
                title="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

        {/* Tabs */}
        <div className="flex gap-1 p-1 bg-zinc-900 rounded-xl w-fit mb-6 border border-zinc-800">
          {TABS.filter(({ id }) => id !== 'analytics' || canSeeAnalytics).map(
            ({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  tab === id
                    ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ),
          )}
        </div>

        {tab === 'editor' && displayCard && (
          <EditorPanel
            card={displayCard}
            showBadge={showBadge}
            onChange={setCardForm}
            onSaved={handleCardSaved}
          />
        )}

        {tab === 'analytics' && (
          <AnalyticsPanel
            analytics={analyticsData}
            viewsLast30={viewsLast30}
            isLoading={analyticsLoading}
            onShare={sharing.share}
          />
        )}
      </div>
    </>
  );
}
