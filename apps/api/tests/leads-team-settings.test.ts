import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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

describe('teams', () => {
  it('requires a plan with teams to create a team', async () => {
    const free = await createUser();
    await request(app).post('/api/team').set(free.auth).send({ name: 'Crew' }).expect(403);
  });

  it('adds a member only after they accept, and gives no hint about unknown emails', async () => {
    const owner = await createUser({ plan: 'plus' });
    const invitee = await createUser();
    await request(app).post('/api/team').set(owner.auth).send({ name: 'Crew' }).expect(201);

    const known = await request(app)
      .post('/api/team/invite')
      .set(owner.auth)
      .send({ email: invitee.email });
    const unknown = await request(app)
      .post('/api/team/invite')
      .set(owner.auth)
      .send({ email: 'ghost@example.com' });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body.data.message.replace(invitee.email, 'X')).toBe(
      unknown.body.data.message.replace('ghost@example.com', 'X'),
    );

    const pending = await prisma.user.findUniqueOrThrow({ where: { id: invitee.id } });
    expect(pending.teamId).toBeNull();

    const invites = await request(app).get('/api/team/invites').set(invitee.auth).expect(200);
    expect(invites.body.data).toHaveLength(1);
    expect(invites.body.data[0].teamName).toBe('Crew');

    await request(app)
      .post(`/api/team/invites/${invites.body.data[0].id}/accept`)
      .set(invitee.auth)
      .expect(200);
    const joined = await prisma.user.findUniqueOrThrow({ where: { id: invitee.id } });
    expect(joined.teamId).not.toBeNull();

    await request(app).post('/api/team/leave').set(invitee.auth).expect(200);
    await request(app).post('/api/team/leave').set(owner.auth).expect(400);
  });

  it("does not let someone accept another user's invitation", async () => {
    const owner = await createUser({ plan: 'plus' });
    const invitee = await createUser();
    const stranger = await createUser();
    await request(app).post('/api/team').set(owner.auth).send({ name: 'Private' }).expect(201);
    await request(app)
      .post('/api/team/invite')
      .set(owner.auth)
      .send({ email: invitee.email })
      .expect(200);
    const invite = await prisma.teamInvite.findFirstOrThrow({ where: { userId: invitee.id } });

    await request(app).post(`/api/team/invites/${invite.id}/accept`).set(stranger.auth).expect(404);
    await request(app).delete(`/api/team/invites/${invite.id}`).set(stranger.auth).expect(404);
    await request(app).delete(`/api/team/invites/${invite.id}`).set(invitee.auth).expect(200);
  });

  it('ignores attempts to raise the member limit', async () => {
    const owner = await createUser({ plan: 'plus' });
    await request(app).post('/api/team').set(owner.auth).send({ name: 'Limited' }).expect(201);
    await request(app).put('/api/team').set(owner.auth).send({ maxCards: 100 });
    const team = await prisma.team.findUniqueOrThrow({ where: { ownerId: owner.id } });
    expect(team.maxCards).toBe(5);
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
