import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const sentTokens: { reset: string[]; verify: string[] } = { reset: [], verify: [] };
vi.mock('../src/utils/email', () => ({
  sendVerificationEmail: vi.fn(async (_email: string, token: string) => {
    sentTokens.verify.push(token);
  }),
  sendPasswordResetEmail: vi.fn(async (_email: string, token: string) => {
    sentTokens.reset.push(token);
  }),
  sendWelcomeEmail: vi.fn(async () => undefined),
  sendProUpgradeEmail: vi.fn(async () => undefined),
}));

import { app } from '../src/app';
import { prisma } from '../src/config/prisma';
import { hashToken } from '../src/utils/tokenHash';
import { createUser, PASSWORD, refreshCookie, resetDatabase } from './helpers';

beforeAll(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('registration and email verification', () => {
  const email = 'new-user@example.com';

  it('creates an unverified account and stores only a hash of the verification token', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email, password: 'Secret123', name: 'New User' });
    expect(res.status).toBe(201);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(user.emailVerified).toBe(false);
    expect(sentTokens.verify).toHaveLength(1);
    expect(user.verifyToken).toBe(hashToken(sentTokens.verify[0]));
  });

  it('refuses login before the email is verified', async () => {
    const res = await request(app).post('/api/auth/login').send({ email, password: 'Secret123' });
    expect(res.status).toBe(403);
  });

  it('verifies the email with the token from the email and then allows login', async () => {
    const verify = await request(app)
      .post('/api/auth/verify-email')
      .query({ token: sentTokens.verify[0] });
    expect(verify.status).toBe(200);

    const login = await request(app).post('/api/auth/login').send({ email, password: 'Secret123' });
    expect(login.status).toBe(200);
    expect(login.body.data.accessToken).toEqual(expect.any(String));
  });

  it('rejects duplicate registrations', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email, password: 'Secret123', name: 'Again' });
    expect(res.status).toBe(409);
  });
});

describe('login and refresh tokens', () => {
  it('rejects a wrong password', async () => {
    const user = await createUser();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'Wrong1234' });
    expect(res.status).toBe(401);
  });

  it('handles parallel logins of the same account', async () => {
    const user = await createUser();
    const responses = await Promise.all(
      [1, 2, 3].map(() =>
        request(app).post('/api/auth/login').send({ email: user.email, password: PASSWORD }),
      ),
    );
    expect(responses.map((r) => r.status)).toEqual([200, 200, 200]);
  });

  it('stores refresh tokens hashed and rotates them on use', async () => {
    const user = await createUser();
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: PASSWORD });
    const cookie = refreshCookie(login);
    const rawToken = decodeURIComponent(cookie.split('=')[1]);

    const stored = await prisma.refreshToken.findMany({ where: { userId: user.id } });
    expect(stored).toHaveLength(1);
    expect(stored[0].token).toBe(hashToken(rawToken));

    const first = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(first.status).toBe(200);

    const reused = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(reused.status).toBe(401);
  });

  it('lets only one of two concurrent refreshes with the same token succeed', async () => {
    const user = await createUser();
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: PASSWORD });
    const cookie = refreshCookie(login);

    const results = await Promise.all([
      request(app).post('/api/auth/refresh').set('Cookie', cookie),
      request(app).post('/api/auth/refresh').set('Cookie', cookie),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
  });

  it('invalidates the refresh token on logout', async () => {
    const user = await createUser();
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: PASSWORD });
    const cookie = refreshCookie(login);

    await request(app).post('/api/auth/logout').set('Cookie', cookie).expect(200);
    const res = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(res.status).toBe(401);
  });

  it('rejects requests without a valid access token', async () => {
    await request(app).get('/api/auth/me').expect(401);
    await request(app).get('/api/auth/me').set('Authorization', 'Bearer not-a-token').expect(401);
  });
});

describe('password reset', () => {
  it('resets the password with the emailed token and revokes every session', async () => {
    const user = await createUser();
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: PASSWORD });
    const cookie = refreshCookie(login);

    await request(app).post('/api/auth/forgot-password').send({ email: user.email }).expect(200);
    const token = sentTokens.reset.at(-1)!;
    const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.resetToken).toBe(hashToken(token));

    await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'Changed123' })
      .expect(200);
    await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'Again1234' })
      .expect(400);
    await request(app).post('/api/auth/refresh').set('Cookie', cookie).expect(401);
    await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'Changed123' })
      .expect(200);
  });

  it('answers the same way for unknown emails and never resets demo accounts', async () => {
    const before = sentTokens.reset.length;
    const unknown = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody@example.com' });
    await createUser({ email: 'visitor@demo.cardova.app' });
    const demo = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'visitor@demo.cardova.app' });

    expect(unknown.status).toBe(200);
    expect(demo.body.message).toBe(unknown.body.message);
    expect(sentTokens.reset.length).toBe(before);
  });
});
