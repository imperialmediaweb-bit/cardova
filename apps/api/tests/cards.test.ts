import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';
import { findPage } from '../src/webPages';
import { createUser, resetDatabase } from './helpers';

beforeAll(resetDatabase);
afterAll(() => prisma.$disconnect());

async function firstCardId(auth: { Authorization: string }): Promise<string> {
  const res = await request(app).get('/api/card').set(auth).expect(200);
  return res.body.data[0].id;
}

describe('default card', () => {
  it('creates exactly one default card even when the dashboard loads in parallel', async () => {
    const user = await createUser();
    await Promise.all([1, 2, 3, 4].map(() => request(app).get('/api/card').set(user.auth)));
    expect(await prisma.card.count({ where: { userId: user.id } })).toBe(1);
  });
});

describe('card addresses', () => {
  it('stay unique when people with the same name create cards at the same moment', async () => {
    const users = await Promise.all(Array.from({ length: 8 }, () => createUser({ plan: 'plus' })));
    const replies = await Promise.all(
      users.map((user) =>
        request(app).post('/api/card').set(user.auth).send({ displayName: 'Same Name' }),
      ),
    );
    expect(replies.map((reply) => reply.status)).toEqual(users.map(() => 201));
    expect(new Set(replies.map((reply) => reply.body.data.username)).size).toBe(users.length);
  });
});

describe('plan limits', () => {
  it('keeps a free account at one card under parallel create requests', async () => {
    const user = await createUser();
    await firstCardId(user.auth);

    const results = await Promise.all(
      Array.from({ length: 6 }, () => request(app).post('/api/card').set(user.auth).send({})),
    );
    expect(results.every((r) => r.status === 403)).toBe(true);
    expect(await prisma.card.count({ where: { userId: user.id } })).toBe(1);
  });

  it('lets a Plus account create up to ten cards and no more', async () => {
    const user = await createUser({ plan: 'plus' });
    await firstCardId(user.auth);

    const results = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        request(app)
          .post('/api/card')
          .set(user.auth)
          .send({ displayName: `Card ${i}` }),
      ),
    );
    expect(results.filter((r) => r.status === 201 || r.status === 200)).toHaveLength(9);
    expect(await prisma.card.count({ where: { userId: user.id } })).toBe(10);
  });

  it('keeps premium themes for plans that include them', async () => {
    const free = await createUser();
    const cardId = await firstCardId(free.auth);
    const res = await request(app)
      .put(`/api/card/${cardId}`)
      .set(free.auth)
      .send({ theme: 'neon' });
    expect(res.status).toBe(403);
  });

  it('refuses to delete the last remaining card', async () => {
    const user = await createUser();
    const cardId = await firstCardId(user.auth);
    await request(app).delete(`/api/card/${cardId}`).set(user.auth).expect(400);
  });
});

describe('ownership', () => {
  it("hides another user's card behind 404 on every card route", async () => {
    const owner = await createUser({ plan: 'plus' });
    const intruder = await createUser({ plan: 'plus' });
    const cardId = await firstCardId(owner.auth);
    await firstCardId(intruder.auth);

    await request(app).get(`/api/card/${cardId}`).set(intruder.auth).expect(404);
    await request(app)
      .put(`/api/card/${cardId}`)
      .set(intruder.auth)
      .send({ displayName: 'Hacked' })
      .expect(404);
    await request(app).delete(`/api/card/${cardId}`).set(intruder.auth).expect(404);
    await request(app).get(`/api/card/${cardId}/qr`).set(intruder.auth).expect(404);
    await request(app).get(`/api/card/${cardId}/vcf`).set(intruder.auth).expect(404);
    await request(app).get('/api/analytics/views').query({ cardId }).set(intruder.auth).expect(404);
    await request(app).get('/api/leads').query({ cardId }).set(intruder.auth).expect(404);

    const card = await prisma.card.findUniqueOrThrow({ where: { id: cardId } });
    expect(card.displayName).not.toBe('Hacked');
  });

  it('keeps the admin area for admins only', async () => {
    const user = await createUser();
    const admin = await createUser({ role: 'admin' });
    await request(app).get('/api/admin/stats').set(user.auth).expect(403);
    await request(app).get('/api/admin/stats').set(admin.auth).expect(200);
  });
});

describe('public card', () => {
  it('exposes the published card without private fields', async () => {
    const user = await createUser();
    const cardId = await firstCardId(user.auth);
    await request(app)
      .put(`/api/card/${cardId}`)
      .set(user.auth)
      .send({ webhookUrl: 'https://hooks.example.com/cardova' })
      .expect(200);
    const card = await prisma.card.findUniqueOrThrow({ where: { id: cardId } });

    const res = await request(app).get(`/api/public/${card.username}`).expect(200);
    const body = JSON.stringify(res.body);
    expect(res.body.data.username).toBe(card.username);
    expect(body).not.toContain(user.email);
    expect(body).not.toContain(user.id);
    expect(body).not.toContain('hooks.example.com');
  });

  it('records a view with its source', async () => {
    const user = await createUser();
    const cardId = await firstCardId(user.auth);
    const card = await prisma.card.findUniqueOrThrow({ where: { id: cardId } });

    await request(app).get(`/api/public/${card.username}`).query({ src: 'qr' }).expect(200);
    await expect.poll(() => prisma.cardView.count({ where: { cardId, source: 'qr' } })).toBe(1);
  });
});

describe('card content', () => {
  it('accepts only web addresses as social links, without blocking old cards', async () => {
    const user = await createUser();
    const id = await firstCardId(user.auth);
    const save = (socialLinks: object) =>
      request(app).put(`/api/card/${id}`).set(user.auth).send({ socialLinks });

    for (const website of ['javascript:alert(1)', 'data:text/html,x', 'just text', 'ftp://a.com']) {
      const res = await save({ website }).expect(400);
      expect(res.body.message).toContain('https://');
    }
    await save({ email: 'nope' }).expect(400);
    await save({ phone: 'call me' }).expect(400);
    await save({
      website: 'https://example.com/a?b=1',
      linkedin: 'linkedin.com/in/someone',
      email: 'a@example.com',
      phone: '+1 (212) 555-0142',
      github: '',
    }).expect(200);

    await prisma.card.update({ where: { id }, data: { socialLinks: { twitter: '@old handle' } } });
    await save({ twitter: '@old handle', website: 'https://example.com' }).expect(200);
  });

  it('gives open days the usual hours when none were set', async () => {
    const user = await createUser();
    const id = await firstCardId(user.auth);
    const res = await request(app)
      .put(`/api/card/${id}`)
      .set(user.auth)
      .send({
        businessHours: [
          { day: 'Saturday', open: '', close: '', closed: false },
          { day: 'Sunday', open: '', close: '', closed: true },
        ],
      })
      .expect(200);
    expect(res.body.data.businessHours).toEqual([
      { day: 'Saturday', open: '09:00', close: '18:00', closed: false },
      { day: 'Sunday', open: '', close: '', closed: true },
    ]);
  });
});

describe('addresses for search engines', () => {
  it('lists online cards in the sitemap and answers 404 where there is nothing', async () => {
    const user = await createUser({ plan: 'business' });
    const id = await firstCardId(user.auth);
    const { username } = await prisma.card.update({
      where: { id },
      data: { isPublished: true },
    });
    const sitemap = await request(app).get('/sitemap.xml').expect(200);
    expect(sitemap.headers['content-type']).toContain('xml');
    expect(sitemap.text).toContain(`/${username}</loc>`);

    const status = async (path: string, customDomain: string | null = null) =>
      (await findPage(path, customDomain)).status;
    expect(await status('/')).toBe(200);
    expect(await status('/billing/')).toBe(200);
    expect(await status('/join/abc')).toBe(200);
    expect(await status(`/${username}`)).toBe(200);
    expect(await status('/nobody-here')).toBe(404);
    expect(await status('/no/such/page')).toBe(404);

    await prisma.card.update({
      where: { id },
      data: { customDomain: 'cards.acme.com', domainVerified: true },
    });
    expect(await status('/anything', 'cards.acme.com')).toBe(200);
    await prisma.card.update({ where: { id }, data: { isPublished: false } });
    expect(await status(`/${username}`)).toBe(404);
    expect((await request(app).get('/sitemap.xml')).text).not.toContain(`/${username}</loc>`);
  });
});
