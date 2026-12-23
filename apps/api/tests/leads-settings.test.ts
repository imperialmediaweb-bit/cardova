import { afterAll, beforeAll, describe, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';
import { createUser, PASSWORD, resetDatabase, TestUser } from './helpers';

beforeAll(resetDatabase);
afterAll(() => prisma.$disconnect());

async function cardWithLeadForm(user: TestUser) {
  const list = await request(app).get('/api/card').set(user.auth).expect(200);
  const card = list.body.data[0];
  await request(app)
    .put(`/api/card/${card.id}`)
    .set(user.auth)
    .send({ leadFormEnabled: true })
    .expect(200);
  return card as { id: string; username: string };
}

describe('leads', () => {
  it('accepts a public lead only when the lead form is enabled', async () => {
    const owner = await createUser();
    const list = await request(app).get('/api/card').set(owner.auth);
    const username = list.body.data[0].username;
    const lead = { name: 'Visitor', email: 'visitor@example.com', message: 'Hi' };

    await request(app).post(`/api/leads/public/${username}`).send(lead).expect(404);
    await cardWithLeadForm(owner);
    await request(app).post(`/api/leads/public/${username}`).send(lead).expect(200);
  });

  it('validates the lead payload', async () => {
    const owner = await createUser();
    const card = await cardWithLeadForm(owner);
    await request(app)
      .post(`/api/leads/public/${card.username}`)
      .send({ name: '', email: 'nope' })
      .expect(400);
  });

  it('lets only the card owner read, mark and delete leads', async () => {
    const owner = await createUser();
    const intruder = await createUser();
    await request(app).get('/api/card').set(intruder.auth);
    const card = await cardWithLeadForm(owner);
    await request(app)
      .post(`/api/leads/public/${card.username}`)
      .send({ name: 'Lead', email: 'lead@example.com' })
      .expect(200);

    const mine = await request(app)
      .get('/api/leads')
      .query({ cardId: card.id })
      .set(owner.auth)
      .expect(200);
    const leadId = JSON.stringify(mine.body).match(/"id":"([^"]+)"/)![1];

    await request(app).put(`/api/leads/${leadId}/read`).set(intruder.auth).expect(404);
    await request(app).delete(`/api/leads/${leadId}`).set(intruder.auth).expect(404);
    await request(app).put(`/api/leads/${leadId}/read`).set(owner.auth).expect(200);
    await request(app).delete(`/api/leads/${leadId}`).set(owner.auth).expect(200);
  });
});

describe('account settings', () => {
  it('changes the password for a normal account', async () => {
    const user = await createUser();
    await request(app)
      .put('/api/settings/password')
      .set(user.auth)
      .send({ currentPassword: PASSWORD, newPassword: 'Another123' })
      .expect(200);
    await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'Another123' })
      .expect(200);
  });

  it('keeps the shared demo accounts intact', async () => {
    const demo = await createUser({ email: 'shared@demo.cardova.app' });
    await request(app)
      .put('/api/settings/password')
      .set(demo.auth)
      .send({ currentPassword: PASSWORD, newPassword: 'Another123' })
      .expect(403);
    await request(app)
      .put('/api/settings/profile')
      .set(demo.auth)
      .send({ email: 'mine@example.com' })
      .expect(403);
    await request(app)
      .delete('/api/settings/account')
      .set(demo.auth)
      .send({ password: PASSWORD })
      .expect(403);
    await request(app)
      .put('/api/settings/profile')
      .set(demo.auth)
      .send({ name: 'Renamed' })
      .expect(200);
    await request(app)
      .post('/api/auth/login')
      .send({ email: demo.email, password: PASSWORD })
      .expect(200);
  });
});
