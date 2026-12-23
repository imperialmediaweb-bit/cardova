import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { authApi } from '../api/auth';
import { getErrorMessage } from '../api/errors';
import { Plan, planPrice } from '../api/plans';
import { stripeApi } from '../api/stripe';
import CurrentPlan from '../components/billing/CurrentPlan';
import IntervalToggle from '../components/billing/IntervalToggle';
import PlanCard from '../components/billing/PlanCard';
import Navbar from '../components/layout/Navbar';
import FormError from '../components/ui/FormError';
import Spinner from '../components/ui/Spinner';
import { usePlans } from '../hooks/usePlans';
import { BillingInterval, formatPrice, FREE_PLAN_ID, isPaid } from '../lib/plan';
import { useAuthStore } from '../stores/authStore';

const FAQ = [
  {
    q: 'Can I change my plan later?',
    a: 'Yes. When you upgrade, you pay only the difference for the rest of the period. When you downgrade, the unused part is credited to your next invoice. If you have more cards than the smaller plan includes, your oldest cards stay online and the others are hidden, never deleted.',
  },
  {
    q: 'Can I cancel my subscription?',
    a: 'Yes, at any time from this page. Your plan stays active until the end of the period you paid for.',
  },
  {
    q: 'What happens to my cards if I go back to Free?',
    a: 'Nothing is deleted. Your oldest card stays online and the others are hidden until you upgrade again.',
  },
  {
    q: 'What payment methods do you accept?',
    a: 'We accept all major credit cards, debit cards, and Apple Pay / Google Pay through Stripe.',
  },
  {
    q: 'Can I get a refund?',
    a: 'Yes, we offer a 14-day money-back guarantee. Contact us at support@cardova.app.',
  },
];

export default function Billing() {
  const { user, updateUser } = useAuthStore();
  const queryClient = useQueryClient();
  const [interval, setInterval] = useState<BillingInterval>('month');
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const { data: plans, isLoading } = usePlans();
  const { data: billing } = useQuery({
    queryKey: ['subscription'],
    queryFn: () => stripeApi.getSubscription().then((r) => r.data.data),
    // Payments happen on Stripe's pages, so always look again when the page opens.
    staleTime: 0,
  });
  const subscription = billing?.subscription;

  /** Reloads the account, so every page shows the plan as it is now. */
  const refresh = useCallback(async () => {
    queryClient.invalidateQueries({ queryKey: ['subscription'] });
    queryClient.invalidateQueries({ queryKey: ['cards'] });
    queryClient.invalidateQueries({ queryKey: ['company'] });
    const account = (await authApi.getMe().catch(() => null))?.data.data;
    if (account) updateUser(account);
  }, [queryClient, updateUser]);

  useEffect(() => {
    refresh();
    // Coming back from Stripe with the browser's back button restores the page as it was left.
    const onRestore = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setBusy(null);
      refresh();
    };
    window.addEventListener('pageshow', onRestore);
    return () => window.removeEventListener('pageshow', onRestore);
  }, [refresh]);

  const fail = (err: unknown, fallback: string) => {
    const message = getErrorMessage(err, fallback);
    setProblem(message);
    toast.error(message);
  };

  /** Runs one billing action and shows how it went. */
  const run = async (
    key: string,
    action: () => Promise<{ data: { data: { message: string } } }>,
  ) => {
    setBusy(key);
    setProblem(null);
    try {
      const res = await action();
      toast.success(res.data.data.message, { duration: 8000 });
    } catch (err) {
      fail(err, 'Something went wrong. Please try again.');
    } finally {
      await refresh();
      setBusy(null);
    }
  };

  const openStripe = async (
    key: string,
    getUrl: () => Promise<{ data: { data: { url: string } } }>,
  ) => {
    setBusy(key);
    setProblem(null);
    try {
      window.location.href = (await getUrl()).data.data.url;
    } catch (err) {
      fail(err, 'Failed to open Stripe');
      await refresh();
      setBusy(null);
    }
  };

  const handleCancel = () => {
    if (
      !window.confirm('Cancel your subscription? Your plan stays active until the period ends.')
    ) {
      return;
    }
    run('cancel', stripeApi.cancel);
  };

  const monthlyValue = (amount: number, per: BillingInterval) =>
    per === 'year' ? amount / 12 : amount;
  const isUpgrade = (plan: Plan) =>
    !subscription ||
    monthlyValue(planPrice(plan, interval), interval) >
      monthlyValue(subscription.amount, subscription.interval);

  const handleSelect = (plan: Plan) => {
    if (plan.id === FREE_PLAN_ID) return handleCancel();
    if (!subscription) {
      return openStripe(plan.id, () => stripeApi.createCheckout(plan.id, interval));
    }
    const price = `${formatPrice(planPrice(plan, interval))} per ${interval}`;
    const effect = isUpgrade(plan)
      ? 'The difference for the current period is charged now.'
      : 'The unused part of your current plan is credited to your next invoice.';
    const extra = plan.cardLimit === null ? 0 : (billing?.cardCount ?? 0) - plan.cardLimit;
    const cards =
      extra > 0
        ? ` ${extra} of your cards will go offline because ${plan.name} includes ${plan.cardLimit}. Your oldest cards stay online and nothing is deleted.`
        : '';
    if (!window.confirm(`Switch to ${plan.name} for ${price}? ${effect}${cards}`)) return;
    run(plan.id, () => stripeApi.changePlan(plan.id, interval));
  };

  const isCurrent = (plan: Plan) =>
    plan.id === user?.plan.id && (!subscription || subscription.interval === interval);

  const actionFor = (plan: Plan) => {
    if (plan.id === FREE_PLAN_ID) {
      return subscription && !subscription.cancelAtPeriodEnd ? 'Go back to Free' : undefined;
    }
    if (!subscription) return `Get ${plan.name}`;
    if (plan.id === subscription.planId) return `Switch to ${interval}ly`;
    return isUpgrade(plan) ? `Upgrade to ${plan.name}` : `Downgrade to ${plan.name}`;
  };

  return (
    <>
      <Helmet>
        <title>Billing — Cardova</title>
      </Helmet>
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="font-board text-3xl font-bold uppercase tracking-[0.06em] text-zinc-100 mb-2">
          Billing & Subscription
        </h1>
        <p className="text-zinc-400 mb-8">Manage your plan</p>

        {user && (
          <CurrentPlan
            user={user}
            paid={isPaid(user)}
            cardCount={billing?.cardCount}
            subscription={subscription}
            busy={busy === 'cancel' || busy === 'resume'}
            onManagePayment={() => openStripe('portal', stripeApi.createPortal)}
            onCancel={handleCancel}
            onResume={() => run('resume', stripeApi.resume)}
          />
        )}

        <div className="mb-6 empty:hidden">
          <FormError message={problem} />
        </div>

        <div className="mb-6">
          <IntervalToggle value={interval} onChange={setInterval} />
        </div>

        {isLoading ? (
          <Spinner size="lg" className="py-12" />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6 mb-8">
            {plans
              ?.filter((plan) => plan.id === FREE_PLAN_ID || planPrice(plan, interval) > 0)
              .map((plan) => (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  interval={interval}
                  isCurrent={isCurrent(plan)}
                  action={actionFor(plan)}
                  busy={busy === plan.id}
                  onSelect={() => handleSelect(plan)}
                />
              ))}
          </div>
        )}

        <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-zinc-100 mb-4">Frequently Asked Questions</h3>
          <div className="space-y-4">
            {FAQ.map((item) => (
              <div key={item.q}>
                <h4 className="text-sm font-medium text-zinc-300 mb-1">{item.q}</h4>
                <p className="text-sm text-zinc-500">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
