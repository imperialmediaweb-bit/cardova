import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/prisma';
import { signAccessToken } from '../src/utils/jwt';

export const PASSWORD = 'Password123';

let counter = 0;

/** Removes every row except the four standard plans, so each test file starts from an empty database. */
export async function resetDatabase(): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename NOT IN ('Plan', '_prisma_migrations')`;
  const names = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
  if (names) await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${names} CASCADE`);
  await prisma.plan.deleteMany({
    where: { id: { notIn: ['free', 'plus', 'turbo', 'business'] } },
  });
}

export interface TestUser {
  id: string;
  email: string;
  auth: { Authorization: string };
}

export async function createUser(
  options: { plan?: string; email?: string; role?: 'user' | 'admin' } = {},
): Promise<TestUser> {
  counter += 1;
  const email = options.email ?? `user${counter}-${Date.now()}@example.com`;
  const user = await prisma.user.create({
    data: {
      email,
      name: `Test User ${counter}`,
      password: await bcrypt.hash(PASSWORD, 4),
      emailVerified: true,
      planId: options.plan ?? 'free',
      ...(options.role && { role: options.role }),
    },
  });
  const token = signAccessToken({ userId: user.id, email: user.email });
  return { id: user.id, email, auth: { Authorization: `Bearer ${token}` } };
}

type WithCookies = { headers: Record<string, unknown> };

/** The value of a cookie set by a response, as "name=value". */
export function cookieFrom(res: WithCookies, name: string): string {
  const raw = res.headers['set-cookie'];
  const cookies = Array.isArray(raw) ? raw : [String(raw ?? '')];
  const match = cookies.find((c: string) => c.startsWith(`${name}=`));
  if (!match) throw new Error(`${name} cookie missing`);
  return match.split(';')[0];
}

export const refreshCookie = (res: WithCookies) => cookieFrom(res, 'refreshToken');

/** Headers a signed-in browser sends: the session cookie and the token that proves the origin. */
export const browserHeaders = (login: WithCookies) => ({
  Cookie: cookieFrom(login, 'accessToken'),
  'X-CSRF-Token': cookieFrom(login, 'csrfToken').split('=')[1],
});
