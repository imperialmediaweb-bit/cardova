import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';
import { stripe as configuredStripe } from '../src/config/stripe';
import { createUser, resetDatabase, TestUser } from './helpers';

const stripe = configuredStripe!;
const DAY = 24 * 60 * 60;

let admin: TestUser;

beforeAll(async () => {
  await resetDatabase();
  admin = await createUser({ role: 'admin' });
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await prisma.user.deleteMany();
  await prisma.plan.deleteMany({ where: { id: 'studio' } });
  await prisma.$disconnect();
});

function subscription(
  customer: string,
  planId: string,
  overrides: Record<string, unknown> = {},
  interval = 'month',
  amount = 999,
) {
  return {
    id: `sub_${customer}`,
    customer,
    status: 'active',
    cancel_at_period_end: false,
    current_period_end: Math.floor(Date.now() / 1000) + 30 * DAY,
    items: {
      data: [
        {
          id: 'si_1',
          price: { product: `cardova_${planId}`, unit_amount: amount, recurring: { interval } },
        },
      ],
    },
    ...overrides,
  };
}

/** Delivers a webhook; Stripe answers with the same object when the app reads it back. */
function sendEvent(type: string, object: object, secret = 'whsec_cardova_suite') {
  vi.spyOn(stripe.subscriptions, 'retrieve').mockResolvedValue(object as never);
  vi.spyOn(stripe.invoices, 'retrieve').mockResolvedValue(object as never);
  const payload = JSON.stringify({ id: `evt_${Math.random()}`, type, data: { object } });
  return request(app)
    .post('/api/stripe/webhook')
    .set('Content-Type', 'application/json')
    .set('stripe-signature', stripe.webhooks.generateTestHeaderString({ payload, secret }))
    .send(payload);
}

/** A customer whose subscription has already been confirmed by Stripe. */
async function subscriber(planId: string, interval = 'month', amount = 999) {
  const user = await createUser();
  const customer = `cus_${user.id}`;
  await prisma.user.update({ where: { id: user.id }, data: { stripeCustomerId: customer } });
  await sendEvent(
    'customer.subscription.created',
    subscription(customer, planId, {}, interval, amount),
  ).expect(200);
  return { ...user, customer };
}

async function addCards(userId: string, count: number) {
  for (let i = 0; i < count; i++) {
    await prisma.card.create({
      data: {
        userId,
        username: `c${i}-${userId}`,
        displayName: `Card ${i}`,
        createdAt: new Date(Date.now() + i * 1000),
      },
    });
  }
}

const planOf = async (id: string) =>
  (await prisma.user.findUniqueOrThrow({ where: { id } })).planId;

describe('plans on sale', () => {
  it('lists the four plans with their prices and limits', async () => {
    const res = await request(app).get('/api/plans').expect(200);
    expect(
      res.body.data.map((p: Record<string, unknown>) => [
        p.id,
        p.monthlyPrice,
        p.annualPrice,
        p.cardLimit,
      ]),
    ).toEqual([
      ['free', 0, 0, 1],
      ['plus', 999, 9999, 10],
      ['turbo', 2999, 29999, 30],
      ['business', 4999, 49999, null],
    ]);
  });

  it.each([
    ['free', 1],
    ['plus', 10],
    ['turbo', 30],
  ])('stops %s accounts at %i cards', async (plan, limit) => {
    const user = await createUser({ plan });
    await addCards(user.id, limit - 1);
    await request(app).post('/api/card').set(user.auth).send({}).expect(201);
    const res = await request(app).post('/api/card').set(user.auth).send({}).expect(403);
    expect(res.body.message).toContain(`includes ${limit} card`);
  });

  it('lets Business accounts create cards without a limit', async () => {
    const user = await createUser({ plan: 'business' });
    await addCards(user.id, 40);
    await request(app).post('/api/card').set(user.auth).send({}).expect(201);
  });
});

describe('subscribing', () => {
  it('opens checkout for the chosen plan and interval, with coupons allowed', async () => {
    vi.spyOn(stripe.customers, 'create').mockResolvedValue({ id: 'cus_new' } as never);
    vi.spyOn(stripe.products, 'create').mockResolvedValue({} as never);
    const create = vi
      .spyOn(stripe.checkout.sessions, 'create')
      .mockResolvedValue({ url: 'https://checkout.stripe.com/pay' } as never);
    const user = await createUser();

    const res = await request(app)
      .post('/api/stripe/checkout')
      .set(user.auth)
      .send({ planId: 'turbo', interval: 'year' })
      .expect(200);

    expect(res.body.data.url).toBe('https://checkout.stripe.com/pay');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'subscription',
        allow_promotion_codes: true,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'usd',
              product: 'cardova_turbo',
              unit_amount: 29999,
              recurring: { interval: 'year' },
            },
          },
        ],
      }),
    );
  });

  it('does not sell the Free plan, unknown plans or the old lifetime plan', async () => {
    const user = await createUser();
    for (const planId of ['free', 'lifetime', 'nope']) {
      await request(app)
        .post('/api/stripe/checkout')
        .set(user.auth)
        .send({ planId, interval: 'month' })
        .expect(400);
    }
  });

  it('activates the plan from the webhook and refuses a second subscription', async () => {
    const user = await subscriber('plus');
    expect(await planOf(user.id)).toBe('plus');
    await request(app)
      .post('/api/stripe/checkout')
      .set(user.auth)
      .send({ planId: 'turbo', interval: 'month' })
      .expect(409);
  });

  it('rejects webhooks with a bad signature', async () => {
    await sendEvent('customer.subscription.created', subscription('x', 'plus'), 'wrong').expect(
      400,
    );
  });

  it('records each paid invoice once', async () => {
    const user = await subscriber('plus');
    const invoice = {
      id: `in_${user.id}`,
      customer: user.customer,
      amount_paid: 999,
      billing_reason: 'subscription_cycle',
      lines: { data: [{ price: { product: 'cardova_plus', recurring: { interval: 'month' } } }] },
    };
    await sendEvent('invoice.paid', invoice).expect(200);
    await sendEvent('invoice.paid', invoice).expect(200);
    expect(await prisma.payment.count({ where: { userId: user.id } })).toBe(1);
  });
});

describe('changing plan', () => {
  const mockUpdate = (customer: string, planId: string, overrides = {}) => {
    vi.spyOn(stripe.products, 'create').mockResolvedValue({} as never);
    vi.spyOn(stripe.subscriptions, 'retrieve').mockResolvedValue(
      subscription(customer, planId) as never,
    );
    return vi
      .spyOn(stripe.subscriptions, 'update')
      .mockResolvedValue(subscription(customer, planId, overrides) as never);
  };

  it('upgrades at once and charges the difference', async () => {
    const user = await subscriber('plus');
    const update = mockUpdate(user.customer, 'turbo');
    await request(app)
      .post('/api/stripe/change-plan')
      .set(user.auth)
      .send({ planId: 'turbo', interval: 'month' })
      .expect(200);
    expect(update.mock.calls[0][1]).toMatchObject({ proration_behavior: 'always_invoice' });
    expect(await planOf(user.id)).toBe('turbo');
  });

  it('downgrades with a credit, but only when the cards fit', async () => {
    const user = await subscriber('turbo', 'month', 2999);
    await addCards(user.id, 11);
    const update = mockUpdate(user.customer, 'plus');
    const change = () =>
      request(app)
        .post('/api/stripe/change-plan')
        .set(user.auth)
        .send({ planId: 'plus', interval: 'month' });

    const refused = await change().expect(400);
    expect(refused.body.message).toContain('Delete 1 first');
    expect(update).not.toHaveBeenCalled();

    await prisma.card.deleteMany({ where: { username: `c10-${user.id}` } });
    await change().expect(200);
    expect(update.mock.calls[0][1]).toMatchObject({ proration_behavior: 'create_prorations' });
    expect(await planOf(user.id)).toBe('plus');
  });

  it('keeps the plan after cancelling until the period ends, and can resume', async () => {
    const user = await subscriber('plus');
    mockUpdate(user.customer, 'plus', { cancel_at_period_end: true });
    await request(app).post('/api/stripe/cancel').set(user.auth).expect(200);
    let res = await request(app).get('/api/stripe/subscription').set(user.auth).expect(200);
    expect(res.body.data.subscription.cancelAtPeriodEnd).toBe(true);
    expect(await planOf(user.id)).toBe('plus');

    mockUpdate(user.customer, 'plus');
    await request(app).post('/api/stripe/resume').set(user.auth).expect(200);
    res = await request(app).get('/api/stripe/subscription').set(user.auth).expect(200);
    expect(res.body.data.subscription.cancelAtPeriodEnd).toBe(false);
  });

  it('hides cards over the limit when a plan ends and brings them back on renewal', async () => {
    const user = await subscriber('plus');
    await addCards(user.id, 3);
    const status = async (i: number) =>
      (await request(app).get(`/api/public/c${i}-${user.id}`)).status;

    await sendEvent(
      'customer.subscription.deleted',
      subscription(user.customer, 'plus', { status: 'canceled' }),
    ).expect(200);
    expect(await planOf(user.id)).toBe('free');
    expect([await status(0), await status(1), await status(2)]).toEqual([200, 404, 404]);
    expect(await prisma.card.count({ where: { userId: user.id } })).toBe(3);

    await sendEvent(
      'customer.subscription.created',
      subscription(user.customer, 'plus', { id: 'sub_again' }),
    ).expect(200);
    expect([await status(0), await status(1), await status(2)]).toEqual([200, 200, 200]);
  });

  it('ignores late events about an old subscription', async () => {
    const user = await subscriber('plus');
    await sendEvent(
      'customer.subscription.deleted',
      subscription(user.customer, 'plus', { id: 'sub_old', status: 'canceled' }),
    ).expect(200);
    expect(await planOf(user.id)).toBe('plus');
  });

  it('keeps past lifetime buyers on Plus after a subscription ends', async () => {
    const user = await subscriber('turbo');
    await prisma.payment.create({
      data: { userId: user.id, stripeId: `cs_${user.id}`, amount: 1900, type: 'LIFETIME' },
    });
    await sendEvent(
      'customer.subscription.deleted',
      subscription(user.customer, 'turbo', { status: 'canceled' }),
    ).expect(200);
    expect(await planOf(user.id)).toBe('plus');
  });
});

describe('admin', () => {
  const api = (method: 'get' | 'post' | 'put' | 'delete', path: string) =>
    request(app)[method](`/api/admin${path}`).set(admin.auth);

  it('is closed to normal users', async () => {
    const user = await createUser();
    for (const path of ['/plans', '/coupons', '/stats']) {
      await request(app).get(`/api/admin${path}`).set(user.auth).expect(403);
    }
  });

  it('creates, edits, deactivates and reactivates a plan', async () => {
    await api('post', '/plans')
      .send({ name: 'Studio', monthlyPrice: 1500, annualPrice: 15000, cardLimit: 5, features: [] })
      .expect(201);
    const onSale = async () =>
      (await request(app).get('/api/plans')).body.data.find(
        (p: { id: string }) => p.id === 'studio',
      );
    expect(await onSale()).toMatchObject({ monthlyPrice: 1500, cardLimit: 5 });

    await api('put', '/plans/studio')
      .send({ monthlyPrice: 1800, features: ['teams'] })
      .expect(200);
    expect(await onSale()).toMatchObject({ monthlyPrice: 1800, features: ['teams'] });

    await api('put', '/plans/studio').send({ active: false }).expect(200);
    expect(await onSale()).toBeUndefined();
    await api('put', '/plans/studio').send({ active: true }).expect(200);
    expect(await onSale()).toBeDefined();
  });

  it('protects the Free plan', async () => {
    await api('put', '/plans/free').send({ active: false }).expect(400);
    await api('put', '/plans/free').send({ monthlyPrice: 100 }).expect(400);
  });

  it('applies a new card limit and feature switch to existing accounts at once', async () => {
    const user = await createUser({ plan: 'studio' });
    await addCards(user.id, 3);
    await api('put', '/plans/studio').send({ cardLimit: 2 }).expect(200);
    await request(app).get(`/api/public/c2-${user.id}`).expect(404);
    await api('put', '/plans/studio').send({ cardLimit: null }).expect(200);
    await request(app).get(`/api/public/c2-${user.id}`).expect(200);

    const list = await request(app).get('/api/card').set(user.auth);
    const useNeon = () =>
      request(app).put(`/api/card/${list.body.data[0].id}`).set(user.auth).send({ theme: 'neon' });
    await useNeon().expect(403);
    await api('put', '/plans/studio')
      .send({ features: ['premium_themes'] })
      .expect(200);
    await useNeon().expect(200);
  });

  it('gives any plan by hand, stopping the billing of paying customers', async () => {
    const user = await createUser();
    await api('put', `/users/${user.id}`).send({ planId: 'business' }).expect(200);
    expect(await planOf(user.id)).toBe('business');

    const paying = await subscriber('plus');
    const cancel = vi.spyOn(stripe.subscriptions, 'cancel').mockResolvedValue({} as never);
    await api('put', `/users/${paying.id}`).send({ planId: 'business' }).expect(200);
    expect(cancel).toHaveBeenCalledWith(`sub_${paying.customer}`);
    expect(await prisma.subscription.count({ where: { userId: paying.id } })).toBe(0);
    expect(await planOf(paying.id)).toBe('business');

    // Stripe confirms the end afterwards, which must not take the new plan away.
    await sendEvent(
      'customer.subscription.deleted',
      subscription(paying.customer, 'plus', { status: 'canceled' }),
    ).expect(200);
    expect(await planOf(paying.id)).toBe('business');
  });

  it('stops billing before a paying customer is deleted', async () => {
    const paying = await subscriber('plus');
    const cancel = vi.spyOn(stripe.subscriptions, 'cancel').mockResolvedValue({} as never);
    await api('delete', `/users/${paying.id}`).expect(200);
    expect(cancel).toHaveBeenCalledWith(`sub_${paying.customer}`);
  });

  it('reports monthly and annual recurring revenue', async () => {
    await prisma.subscription.deleteMany();
    await subscriber('plus', 'month', 999);
    await subscriber('turbo', 'year', 29999);
    const res = await api('get', '/stats').expect(200);
    expect(res.body.data).toMatchObject({
      mrr: 34.99,
      arr: 419.87,
      monthlySubscriptions: 1,
      annualSubscriptions: 1,
    });
  });

  it('creates and deactivates a coupon', async () => {
    const promo = {
      id: 'promo_1',
      code: 'SPRING20',
      active: true,
      times_redeemed: 0,
      max_redemptions: null,
      expires_at: null,
      coupon: { percent_off: 20, amount_off: null, duration: 'once', duration_in_months: null },
    };
    vi.spyOn(stripe.promotionCodes, 'list').mockResolvedValue({ data: [] } as never);
    const coupon = vi.spyOn(stripe.coupons, 'create').mockResolvedValue({ id: 'c1' } as never);
    vi.spyOn(stripe.promotionCodes, 'create').mockResolvedValue(promo as never);
    const res = await api('post', '/coupons')
      .send({ code: 'spring20', type: 'percent', value: 20, duration: 'once' })
      .expect(201);
    expect(res.body.data).toMatchObject({ code: 'SPRING20', percentOff: 20, active: true });
    expect(coupon).toHaveBeenCalledWith({ name: 'SPRING20', duration: 'once', percent_off: 20 });

    await api('post', '/coupons')
      .send({ code: 'TOOMUCH', type: 'percent', value: 120, duration: 'once' })
      .expect(400);

    const update = vi
      .spyOn(stripe.promotionCodes, 'update')
      .mockResolvedValue({ ...promo, active: false } as never);
    await api('delete', '/coupons/promo_1').expect(200);
    expect(update).toHaveBeenCalledWith('promo_1', { active: false });
  });
});
