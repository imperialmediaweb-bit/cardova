import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';
import { isPublicHttpsUrl } from '../src/utils/outboundUrl';
import { createUser, resetDatabase } from './helpers';

beforeAll(resetDatabase);
afterAll(() => prisma.$disconnect());
afterEach(() => vi.unstubAllGlobals());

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
