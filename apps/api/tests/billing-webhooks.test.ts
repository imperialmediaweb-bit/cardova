import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import Stripe from 'stripe';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';
import { stripe as appStripe } from '../src/config/stripe';
import { isPublicHttpsUrl } from '../src/utils/outboundUrl';
import { createUser, resetDatabase } from './helpers';

const stripe = new Stripe('sk_test_cardova_suite', { apiVersion: '2023-10-16' });

beforeAll(resetDatabase);
afterAll(() => prisma.$disconnect());
afterEach(() => vi.unstubAllGlobals());

function sendStripeEvent(event: object, secret = 'whsec_cardova_suite') {
  const payload = JSON.stringify(event);
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret });
  return request(app)
    .post('/api/stripe/webhook')
    .set('Content-Type', 'application/json')
    .set('stripe-signature', signature)
    .send(payload);
}

function checkoutCompleted(userId: string, sessionId: string, plan: 'monthly' | 'lifetime') {
  return {
    id: `evt_${sessionId}`,
    type: 'checkout.session.completed',
    data: { object: { id: sessionId, amount_total: 4900, metadata: { userId, plan } } },
  };
}

describe('Stripe checkout', () => {
  afterEach(() => vi.restoreAllMocks());

  it('sells Pro as a monthly subscription', async () => {
    vi.spyOn(appStripe!.customers, 'create').mockResolvedValue({ id: 'cus_new' } as never);
    const createSession = vi
      .spyOn(appStripe!.checkout.sessions, 'create')
      .mockResolvedValue({ url: 'https://checkout.stripe.com/pay' } as never);
    const user = await createUser();

    const res = await request(app)
      .post('/api/stripe/checkout')
      .set(user.auth)
      .send({ plan: 'monthly' })
      .expect(200);

    expect(res.body.data.url).toBe('https://checkout.stripe.com/pay');
    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'subscription',
        line_items: [{ price: 'price_monthly_suite', quantity: 1 }],
      }),
    );
  });

  it('no longer sells the lifetime plan', async () => {
    const createSession = vi.spyOn(appStripe!.checkout.sessions, 'create');
    const user = await createUser();

    await request(app)
      .post('/api/stripe/checkout')
      .set(user.auth)
      .send({ plan: 'lifetime' })
      .expect(400);

    expect(createSession).not.toHaveBeenCalled();
  });
});

describe('Stripe webhook', () => {
  it('rejects events with a bad signature', async () => {
    const user = await createUser();
    const res = await sendStripeEvent(
      checkoutCompleted(user.id, 'cs_forged', 'lifetime'),
      'whsec_wrong',
    );
    expect(res.status).toBe(400);
    const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.isPro).toBe(false);
  });

  it('upgrades the user once even when Stripe retries the same event', async () => {
    const user = await createUser();
    const event = checkoutCompleted(user.id, 'cs_retry', 'monthly');

    await sendStripeEvent(event).expect(200);
    await sendStripeEvent(event).expect(200);

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.isPro).toBe(true);
    expect(await prisma.payment.count({ where: { userId: user.id } })).toBe(1);
  });

  it('removes Pro when a subscription ends, unless the user bought lifetime', async () => {
    const monthly = await createUser();
    const lifetime = await createUser();
    await prisma.user.update({
      where: { id: monthly.id },
      data: { stripeCustomerId: 'cus_monthly' },
    });
    await prisma.user.update({
      where: { id: lifetime.id },
      data: { stripeCustomerId: 'cus_lifetime' },
    });
    await sendStripeEvent(checkoutCompleted(monthly.id, 'cs_monthly', 'monthly')).expect(200);
    await sendStripeEvent(checkoutCompleted(lifetime.id, 'cs_lifetime', 'lifetime')).expect(200);

    for (const customer of ['cus_monthly', 'cus_lifetime']) {
      await sendStripeEvent({
        id: `evt_del_${customer}`,
        type: 'customer.subscription.deleted',
        data: { object: { id: `sub_${customer}`, customer, status: 'canceled' } },
      }).expect(200);
    }

    expect((await prisma.user.findUniqueOrThrow({ where: { id: monthly.id } })).isPro).toBe(false);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: lifetime.id } })).isPro).toBe(true);
  });
});

describe('outgoing webhook targets', () => {
  it('accepts only public HTTPS hosts', async () => {
    expect(await isPublicHttpsUrl('http://93.184.216.34/hook')).toBe(false);
    expect(await isPublicHttpsUrl('https://127.0.0.1/hook')).toBe(false);
    expect(await isPublicHttpsUrl('https://10.0.0.5/hook')).toBe(false);
    expect(await isPublicHttpsUrl('https://169.254.169.254/latest')).toBe(false);
    expect(await isPublicHttpsUrl('https://[::1]/hook')).toBe(false);
    expect(await isPublicHttpsUrl('https://localhost/hook')).toBe(false);
    expect(await isPublicHttpsUrl('not a url')).toBe(false);
    expect(await isPublicHttpsUrl('https://93.184.216.34/hook')).toBe(true);
  });

  it('delivers subscribed card events and skips the others', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    const user = await createUser();
    const list = await request(app).get('/api/card').set(user.auth);
    const card = list.body.data[0];
    await request(app)
      .put(`/api/card/${card.id}`)
      .set(user.auth)
      .send({
        webhookUrl: 'https://93.184.216.34/hook',
        webhookEvents: ['card.updated', 'lead.created'],
        leadFormEnabled: true,
      })
      .expect(200);

    await request(app).get(`/api/public/${card.username}`).expect(200);
    await request(app)
      .post(`/api/leads/public/${card.username}`)
      .send({ name: 'Lead', email: 'lead@example.com' })
      .expect(200);

    await vi.waitFor(() => {
      const events = fetchMock.mock.calls
        .map((call) => (call as unknown[])[1] as RequestInit)
        .map((init) => (init.headers as Record<string, string>)['X-Cardova-Event']);
      expect(events).toEqual(expect.arrayContaining(['card.updated', 'lead.created']));
      expect(events).not.toContain('view.created');
    });
  });
});
