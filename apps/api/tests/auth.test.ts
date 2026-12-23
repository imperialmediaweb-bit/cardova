import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const sentTokens = {
  reset: [] as string[],
  verify: [] as string[],
  change: [] as string[],
  cancel: [] as string[],
};
const notices: string[] = [];
vi.mock('../src/utils/email', () => ({
  sendVerificationEmail: vi.fn(async (_email: string, token: string) => {
    sentTokens.verify.push(token);
  }),
  sendPasswordResetEmail: vi.fn(async (_email: string, token: string) => {
    sentTokens.reset.push(token);
  }),
  sendWelcomeEmail: vi.fn(async () => undefined),
  sendUpgradeEmail: vi.fn(async () => undefined),
  sendPasswordChangedEmail: vi.fn(async (email: string) => {
    notices.push(`password:${email}`);
  }),
  sendEmailChangeEmail: vi.fn(async (_email: string, token: string) => {
    sentTokens.change.push(token);
  }),
  sendEmailChangeNotice: vi.fn(async (email: string, _newEmail: string, token: string) => {
    notices.push(`change:${email}`);
    sentTokens.cancel.push(token);
  }),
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

  it('says so when the link is opened again, and rejects unknown links', async () => {
    const again = await request(app)
      .post('/api/auth/verify-email')
      .query({ token: sentTokens.verify[0] })
      .expect(200);
    expect(again.body.message).toContain('already confirmed');
    await request(app).post('/api/auth/verify-email').query({ token: 'unknown' }).expect(400);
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
    expect(notices).toContain(`password:${user.email}`);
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

describe('changing the email', () => {
  const logIn = (email: string) =>
    request(app).post('/api/auth/login').send({ email, password: PASSWORD });
  const open = (token: string) => request(app).post('/api/auth/verify-email').query({ token });

  async function requestChange(newEmail: string) {
    const user = await createUser();
    const res = await request(app)
      .put('/api/settings/profile')
      .set(user.auth)
      .send({ name: 'Renamed', email: newEmail })
      .expect(200);
    expect(res.body.data).toMatchObject({
      name: 'Renamed',
      email: user.email,
      pendingEmail: newEmail,
    });
    return user;
  }

  it('keeps the current address working until the new one is confirmed', async () => {
    const user = await requestChange('moved@example.com');
    expect(notices).toContain(`change:${user.email}`);
    await logIn(user.email).expect(200);
    await logIn('moved@example.com').expect(401);

    const token = sentTokens.change.at(-1)!;
    await open(token).expect(200);
    await logIn('moved@example.com').expect(200);
    await logIn(user.email).expect(401);

    expect((await open(token).expect(200)).body.message).toContain('already confirmed');
  });

  it('can be cancelled from the old address or from the account', async () => {
    const user = await requestChange('attacker@example.com');
    const cancel = (token: string) =>
      request(app).post('/api/auth/cancel-email-change').send({ token });
    await cancel('unknown').expect(400);
    await cancel(sentTokens.cancel.at(-1)!).expect(200);
    await open(sentTokens.change.at(-1)!).expect(400);
    await logIn(user.email).expect(200);

    const other = await requestChange('typo@example.com');
    await request(app).delete('/api/settings/email-change').set(other.auth).expect(200);
    await open(sentTokens.change.at(-1)!).expect(400);
  });

  it('refuses addresses in use, also when they are taken meanwhile, and expired links', async () => {
    const taken = await createUser();
    const user = await createUser();
    await request(app)
      .put('/api/settings/profile')
      .set(user.auth)
      .send({ email: taken.email })
      .expect(409);

    await requestChange('wanted@example.com');
    await createUser({ email: 'wanted@example.com' });
    await open(sentTokens.change.at(-1)!).expect(409);

    const late = await requestChange('late@example.com');
    await prisma.user.update({
      where: { id: late.id },
      data: { pendingEmailExpiry: new Date(0) },
    });
    await open(sentTokens.change.at(-1)!).expect(400);
  });
});
