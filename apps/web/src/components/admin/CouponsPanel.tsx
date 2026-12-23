import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { adminApi, Coupon, CouponInput } from '../../api/admin';
import { getErrorMessage } from '../../api/errors';
import { formatPrice } from '../../lib/plan';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Spinner from '../ui/Spinner';

const EMPTY = {
  code: '',
  type: 'percent' as CouponInput['type'],
  value: '',
  duration: 'once' as CouponInput['duration'],
  months: '3',
  maxRedemptions: '',
  expiresAt: '',
};

const SELECT_CLASS =
  'w-full px-4 py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-100 focus:outline-none focus:ring-2 focus:ring-brass-500';

const describe = (coupon: Coupon) =>
  [
    coupon.percentOff !== null
      ? `${coupon.percentOff}% off`
      : `${formatPrice(coupon.amountOff ?? 0)} off`,
    {
      once: 'first payment',
      repeating: `for ${coupon.months} months`,
      forever: 'every payment',
    }[coupon.duration],
    `used ${coupon.timesRedeemed}${coupon.maxRedemptions ? ` of ${coupon.maxRedemptions}` : ''} times`,
    coupon.expiresAt && `until ${new Date(coupon.expiresAt).toLocaleDateString()}`,
  ]
    .filter(Boolean)
    .join(' · ');

/** Discount codes customers type at checkout. */
export default function CouponsPanel() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const set = (fields: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...fields }));

  const {
    data: coupons,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['admin-coupons'],
    queryFn: () => adminApi.listCoupons().then((r) => r.data.data),
    retry: false,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin-coupons'] });

  const create = useMutation({
    mutationFn: () =>
      adminApi.createCoupon({
        code: form.code,
        type: form.type,
        value: form.type === 'percent' ? Number(form.value) : Math.round(Number(form.value) * 100),
        duration: form.duration,
        ...(form.duration === 'repeating' && { months: Number(form.months) }),
        ...(form.maxRedemptions && { maxRedemptions: Number(form.maxRedemptions) }),
        // Valid through the end of the chosen day.
        ...(form.expiresAt && {
          expiresAt: new Date(`${form.expiresAt}T23:59:59`).toISOString(),
        }),
      }),
    onSuccess: () => {
      setForm(EMPTY);
      refresh();
      toast.success('Coupon created');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to create the coupon')),
  });

  const deactivate = useMutation({
    mutationFn: adminApi.deactivateCoupon,
    onSuccess: () => {
      refresh();
      toast.success('Coupon deactivated');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to deactivate the coupon')),
  });

  if (isLoading) return <Spinner size="lg" className="py-12" />;
  if (error) {
    return (
      <p className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl text-sm text-zinc-400">
        {getErrorMessage(error, 'Failed to load coupons')}. Coupons are stored in Stripe, so the
        Stripe key has to be set on the server first.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <form
        aria-label="New coupon"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
        className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-5">
          <Input
            label="Code"
            value={form.code}
            required
            pattern="[A-Za-z0-9]{3,30}"
            title="3 to 30 letters or numbers"
            placeholder="SPRING20"
            onChange={(e) => set({ code: e.target.value.toUpperCase() })}
          />
          <label className="space-y-1.5 text-sm font-medium text-zinc-300">
            <span className="block">Discount type</span>
            <select
              className={SELECT_CLASS}
              value={form.type}
              onChange={(e) => set({ type: e.target.value as CouponInput['type'] })}
            >
              <option value="percent">Percent (%)</option>
              <option value="amount">Fixed amount ($)</option>
            </select>
          </label>
          <Input
            label="Discount"
            type="number"
            required
            min="0.01"
            max={form.type === 'percent' ? 100 : undefined}
            step="0.01"
            value={form.value}
            onChange={(e) => set({ value: e.target.value })}
          />
          <label className="space-y-1.5 text-sm font-medium text-zinc-300">
            <span className="block">Applies to</span>
            <select
              className={SELECT_CLASS}
              value={form.duration}
              onChange={(e) => set({ duration: e.target.value as CouponInput['duration'] })}
            >
              <option value="once">First payment</option>
              <option value="repeating">Several months</option>
              <option value="forever">Every payment</option>
            </select>
          </label>
          {form.duration === 'repeating' && (
            <Input
              label="Months"
              type="number"
              required
              min="1"
              max="36"
              value={form.months}
              onChange={(e) => set({ months: e.target.value })}
            />
          )}
          <Input
            label="Maximum uses (optional)"
            type="number"
            min="1"
            value={form.maxRedemptions}
            onChange={(e) => set({ maxRedemptions: e.target.value })}
          />
          <Input
            label="Last day (optional)"
            type="date"
            value={form.expiresAt}
            onChange={(e) => set({ expiresAt: e.target.value })}
          />
        </div>
        <Button type="submit" isLoading={create.isPending}>
          Create coupon
        </Button>
      </form>

      {coupons?.length === 0 && <p className="text-sm text-zinc-500">No coupons yet.</p>}
      {coupons?.map((coupon) => (
        <div
          key={coupon.id}
          className="px-6 py-4 flex flex-wrap items-center justify-between gap-3 bg-zinc-900/50 border border-zinc-800 rounded-2xl"
        >
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono font-semibold text-zinc-100">{coupon.code}</span>
              <Badge variant={coupon.active ? 'success' : 'default'}>
                {coupon.active ? 'Active' : 'Inactive'}
              </Badge>
            </div>
            <p className="text-sm text-zinc-500">{describe(coupon)}</p>
          </div>
          {coupon.active && (
            <Button
              size="sm"
              variant="ghost"
              disabled={deactivate.isPending}
              onClick={() => deactivate.mutate(coupon.id)}
            >
              Deactivate
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
