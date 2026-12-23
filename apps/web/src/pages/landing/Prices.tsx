import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { planPrice } from '../../api/plans';
import { usePlans } from '../../hooks/usePlans';
import {
  advertisedFeatures,
  BASE_FEATURES,
  BillingInterval,
  cardLimitLabel,
  formatPrice,
  FREE_PLAN_ID,
} from '../../lib/plan';
import { useAuthStore } from '../../stores/authStore';
import { Board } from './board';
import Pressed from './Pressed';

const INTERVALS: { id: BillingInterval; label: string }[] = [
  { id: 'month', label: 'Monthly' },
  { id: 'year', label: 'Yearly' },
];

/** The plans on sale, read from the server so admin changes show up here. */
export default function Prices() {
  const { user } = useAuthStore();
  const { data: plans } = usePlans();
  const [interval, setInterval] = useState<BillingInterval>('month');

  // The section grows once the plans arrive, which moves everything below it.
  useEffect(() => {
    if (plans) ScrollTrigger.refresh();
  }, [plans]);

  return (
    <section className="lb-sec lb-prices" id="pricing">
      <h2 className="lb-h2">
        <Pressed text="Start free, grow later" />
      </h2>
      <p className="lb-lede">One card costs nothing. Change or cancel a paid plan anytime.</p>
      <div className="lb-interval" role="group" aria-label="Billing period">
        {INTERVALS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={interval === id}
            onClick={() => setInterval(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <Board>
        {plans
          ?.filter((plan) => plan.id === FREE_PLAN_ID || planPrice(plan, interval) > 0)
          .map((plan) => {
            const isFree = plan.id === FREE_PLAN_ID;
            const features = isFree ? BASE_FEATURES : advertisedFeatures(plan.features);
            return (
              <div className="lb-price" key={plan.id}>
                <h3>{plan.name}</h3>
                <div className="lb-amount">
                  {formatPrice(planPrice(plan, interval))}
                  <small>{isFree ? 'forever' : `per ${interval}`}</small>
                </div>
                <ul>
                  <li>{cardLimitLabel(plan.cardLimit)}</li>
                  {features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
                <Link
                  to={user ? '/billing' : '/register'}
                  className={isFree ? 'lb-btn-line' : 'lb-btn-brass'}
                >
                  {isFree ? 'Start free' : `Get ${plan.name}`}
                </Link>
              </div>
            );
          })}
      </Board>
    </section>
  );
}
