import { CreditCard, Crown } from 'lucide-react';
import type { Subscription } from '../../api/stripe';
import { formatPrice } from '../../lib/plan';
import type { User } from '../../stores/authStore';
import Button from '../ui/Button';

interface CurrentPlanProps {
  user: User;
  paid: boolean;
  cardCount: number | undefined;
  subscription: Subscription | null | undefined;
  busy: boolean;
  onManagePayment: () => void;
  onCancel: () => void;
  onResume: () => void;
}

function renewalText(subscription: Subscription) {
  const date = new Date(subscription.currentPeriodEnd).toLocaleDateString(undefined, {
    dateStyle: 'medium',
  });
  if (subscription.cancelAtPeriodEnd) return `Cancelled. Your plan stays active until ${date}.`;
  if (subscription.status === 'past_due') {
    return 'Your last payment failed. Update your card to keep the plan.';
  }
  return `${formatPrice(subscription.amount)} per ${subscription.interval}, renews on ${date}.`;
}

/** Summary of what the account has now, with the controls for its subscription. */
export default function CurrentPlan({
  user,
  paid,
  cardCount,
  subscription,
  busy,
  onManagePayment,
  onCancel,
  onResume,
}: CurrentPlanProps) {
  const { name, cardLimit } = user.plan;
  const Icon = paid ? Crown : CreditCard;

  return (
    <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 mb-8 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <div
          className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${
            paid ? 'bg-gradient-to-br from-brass-300 to-brass-600' : 'bg-zinc-800'
          }`}
        >
          <Icon className={`w-6 h-6 ${paid ? 'text-white' : 'text-zinc-400'}`} />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-zinc-100">{name} plan</h2>
          <p className="text-sm text-zinc-400">
            {cardCount !== undefined &&
              `${cardCount} of ${cardLimit === null ? 'unlimited' : cardLimit} cards used. `}
            {subscription && renewalText(subscription)}
          </p>
        </div>
      </div>

      {subscription && (
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" size="sm" onClick={onManagePayment}>
            Manage payment
          </Button>
          {subscription.cancelAtPeriodEnd ? (
            <Button size="sm" isLoading={busy} onClick={onResume}>
              Resume subscription
            </Button>
          ) : (
            <Button variant="danger" size="sm" isLoading={busy} onClick={onCancel}>
              Cancel subscription
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
