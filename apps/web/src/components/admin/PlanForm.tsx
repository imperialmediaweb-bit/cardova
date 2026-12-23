import { useState } from 'react';
import type { AdminPlan, PlanInput } from '../../api/admin';
import { Feature, FEATURE_LABELS, FREE_PLAN_ID } from '../../lib/plan';
import Button from '../ui/Button';
import Input from '../ui/Input';

interface PlanFormProps {
  /** Left out when creating a new plan. */
  plan?: AdminPlan;
  saving: boolean;
  onSave: (data: PlanInput) => void;
  onCancel: () => void;
}

const toDollars = (cents: number | undefined) => (cents ? (cents / 100).toFixed(2) : '');
const toCents = (dollars: string) => Math.round(Number(dollars || 0) * 100);

/** Creates or edits a plan: name, prices, card limit and features. */
export default function PlanForm({ plan, saving, onSave, onCancel }: PlanFormProps) {
  const isFree = plan?.id === FREE_PLAN_ID;
  const [name, setName] = useState(plan?.name ?? '');
  const [description, setDescription] = useState(plan?.description ?? '');
  const [monthly, setMonthly] = useState(toDollars(plan?.monthlyPrice));
  const [annual, setAnnual] = useState(toDollars(plan?.annualPrice));
  const [unlimited, setUnlimited] = useState(plan?.cardLimit === null);
  const [cardLimit, setCardLimit] = useState(String(plan?.cardLimit ?? 10));
  const [features, setFeatures] = useState<Feature[]>(plan?.features ?? []);

  const toggleFeature = (feature: Feature) =>
    setFeatures((current) =>
      current.includes(feature) ? current.filter((f) => f !== feature) : [...current, feature],
    );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      name: name.trim(),
      description: description.trim(),
      monthlyPrice: toCents(monthly),
      annualPrice: toCents(annual),
      cardLimit: unlimited ? null : Number(cardLimit),
      features,
      active: plan?.active ?? true,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-label={plan ? `Edit ${plan.name}` : 'New plan'}
      className="p-6 space-y-5 bg-zinc-900/50 border border-zinc-800 rounded-2xl"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Name"
          value={name}
          required
          minLength={2}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
        />
        <Input
          label="Description"
          value={description}
          maxLength={160}
          onChange={(e) => setDescription(e.target.value)}
        />
        {!isFree && (
          <>
            <Input
              label="Monthly price ($)"
              type="number"
              min="0"
              step="0.01"
              value={monthly}
              helperText="Leave empty to sell it yearly only."
              onChange={(e) => setMonthly(e.target.value)}
            />
            <Input
              label="Yearly price ($)"
              type="number"
              min="0"
              step="0.01"
              value={annual}
              helperText="Leave empty to sell it monthly only."
              onChange={(e) => setAnnual(e.target.value)}
            />
          </>
        )}
        <div>
          <Input
            label="Card limit"
            type="number"
            min="1"
            required={!unlimited}
            disabled={unlimited}
            value={unlimited ? '' : cardLimit}
            placeholder={unlimited ? 'Unlimited' : undefined}
            onChange={(e) => setCardLimit(e.target.value)}
          />
          <label className="flex items-center gap-2 mt-2 text-sm text-zinc-400">
            <input
              type="checkbox"
              className="accent-brass-500"
              checked={unlimited}
              onChange={(e) => setUnlimited(e.target.checked)}
            />
            Unlimited cards
          </label>
        </div>
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-zinc-300 mb-2">Features</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {(Object.keys(FEATURE_LABELS) as Feature[]).map((feature) => (
            <label key={feature} className="flex items-center gap-2 text-sm text-zinc-300">
              <input
                type="checkbox"
                className="accent-brass-500"
                checked={features.includes(feature)}
                onChange={() => toggleFeature(feature)}
              />
              {FEATURE_LABELS[feature]}
            </label>
          ))}
        </div>
      </fieldset>

      {plan && (
        <p className="text-xs text-zinc-500">
          New prices apply to new subscriptions. The card limit and features change for everyone on
          this plan right away.
        </p>
      )}

      <div className="flex gap-3">
        <Button type="submit" isLoading={saving}>
          {plan ? 'Save plan' : 'Create plan'}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
