import { Check } from 'lucide-react';
import { Plan, planPrice } from '../../api/plans';
import {
  advertisedFeatures,
  BASE_FEATURES,
  BillingInterval,
  cardLimitLabel,
  formatPrice,
} from '../../lib/plan';
import Button from '../ui/Button';

interface PlanCardProps {
  plan: Plan;
  interval: BillingInterval;
  isCurrent: boolean;
  /** Text of the button; left out when there is nothing to do. */
  action?: string;
  busy: boolean;
  onSelect: () => void;
}

export default function PlanCard({
  plan,
  interval,
  isCurrent,
  action,
  busy,
  onSelect,
}: PlanCardProps) {
  const features = [
    cardLimitLabel(plan.cardLimit),
    ...BASE_FEATURES,
    ...advertisedFeatures(plan.features),
  ];

  return (
    <section
      aria-label={`${plan.name} plan`}
      className="flex flex-col bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6"
    >
      <h3 className="text-lg font-semibold text-zinc-200">{plan.name}</h3>
      <p className="text-sm text-zinc-500 mb-4">{plan.description}</p>
      <p className="mb-6">
        <span className="text-3xl font-bold text-zinc-100">
          {formatPrice(planPrice(plan, interval))}
        </span>
        {plan.monthlyPrice + plan.annualPrice > 0 && (
          <span className="text-zinc-500 text-sm"> / {interval}</span>
        )}
      </p>
      <ul className="space-y-2.5 mb-6 flex-1">
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-sm text-zinc-300">
            <Check className="w-4 h-4 mt-0.5 text-brass-400 flex-shrink-0" />
            {feature}
          </li>
        ))}
      </ul>
      {isCurrent ? (
        <Button variant="secondary" className="w-full" disabled>
          Current plan
        </Button>
      ) : (
        action && (
          <Button className="w-full" isLoading={busy} onClick={onSelect}>
            {action}
          </Button>
        )
      )}
    </section>
  );
}
