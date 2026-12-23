import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminApi, AdminPlan, PlanInput } from '../../api/admin';
import { getErrorMessage } from '../../api/errors';
import { cardLimitLabel, FEATURE_LABELS, formatPrice, FREE_PLAN_ID } from '../../lib/plan';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import PlanForm from './PlanForm';

/** Create, edit, activate and deactivate plans. */
export default function PlansPanel() {
  const queryClient = useQueryClient();
  // The plan being edited, or 'new' while creating one.
  const [editing, setEditing] = useState<string | null>(null);
  const { data: plans, isLoading } = useQuery({
    queryKey: ['admin-plans'],
    queryFn: () => adminApi.listPlans().then((r) => r.data.data),
  });

  const save = useMutation({
    mutationFn: ({ id, data }: { id?: string; data: Partial<PlanInput> }) =>
      id ? adminApi.updatePlan(id, data) : adminApi.createPlan(data as PlanInput),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-plans'] });
      queryClient.invalidateQueries({ queryKey: ['plans'] });
      setEditing(null);
      toast.success('Plan saved');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save the plan')),
  });

  const toggleActive = (plan: AdminPlan) => {
    const warning = `Deactivate ${plan.name}? Nobody new can choose it. The ${plan.userCount} accounts on it keep it.`;
    if (plan.active && !window.confirm(warning)) return;
    save.mutate({ id: plan.id, data: { active: !plan.active } });
  };

  if (isLoading) return <Spinner size="lg" className="py-12" />;

  return (
    <div className="space-y-4">
      {editing === 'new' ? (
        <PlanForm
          saving={save.isPending}
          onSave={(data) => save.mutate({ data })}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <Button size="sm" onClick={() => setEditing('new')}>
          <Plus className="w-4 h-4 mr-2" />
          New plan
        </Button>
      )}

      {plans?.map((plan) =>
        editing === plan.id ? (
          <PlanForm
            key={plan.id}
            plan={plan}
            saving={save.isPending}
            onSave={(data) => save.mutate({ id: plan.id, data })}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <section
            key={plan.id}
            aria-label={plan.name}
            className="p-6 flex flex-wrap items-start justify-between gap-4 bg-zinc-900/50 border border-zinc-800 rounded-2xl"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-lg font-semibold text-zinc-100">{plan.name}</h3>
                <Badge variant={plan.active ? 'success' : 'warning'}>
                  {plan.active ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <p className="text-sm text-zinc-300">
                {[
                  plan.monthlyPrice > 0 && `${formatPrice(plan.monthlyPrice)} / month`,
                  plan.annualPrice > 0 && `${formatPrice(plan.annualPrice)} / year`,
                  cardLimitLabel(plan.cardLimit),
                  `${plan.userCount} ${plan.userCount === 1 ? 'account' : 'accounts'}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <p className="mt-2 text-xs text-zinc-500">
                {plan.features.map((f) => FEATURE_LABELS[f]).join(', ') || 'Basic features only'}
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => setEditing(plan.id)}>
                Edit
              </Button>
              {plan.id !== FREE_PLAN_ID && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={save.isPending}
                  onClick={() => toggleActive(plan)}
                >
                  {plan.active ? 'Deactivate' : 'Activate'}
                </Button>
              )}
            </div>
          </section>
        ),
      )}
    </div>
  );
}
