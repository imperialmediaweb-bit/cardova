import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/prisma';
import { signAccessToken } from '../src/utils/jwt';

export const PASSWORD = 'Password123';

let counter = 0;

/** Removes every row so each test file starts from an empty database. */
export async function resetDatabase(): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'`;
  const names = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
  if (names) await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${names} CASCADE`);
}

export interface TestUser {
  id: string;
  email: string;
  auth: { Authorization: string };
}

export async function createUser(
  options: { isPro?: boolean; email?: string; role?: 'user' | 'admin' } = {},
): Promise<TestUser> {
  counter += 1;
  const email = options.email ?? `user${counter}-${Date.now()}@example.com`;
  const user = await prisma.user.create({
    data: {
      email,
      name: `Test User ${counter}`,
      password: await bcrypt.hash(PASSWORD, 4),
      emailVerified: true,
      isPro: options.isPro ?? false,
      ...(options.role && { role: options.role }),
    },
  });
  const token = signAccessToken({ userId: user.id, email: user.email });
  return { id: user.id, email, auth: { Authorization: `Bearer ${token}` } };
}

/** Extracts the refresh cookie value from a supertest response. */
export function refreshCookie(res: { headers: Record<string, unknown> }): string {
  const raw = res.headers['set-cookie'];
  const cookies = Array.isArray(raw) ? raw : [String(raw ?? '')];
  const match = cookies.find((c: string) => c.startsWith('refreshToken='));
  if (!match) throw new Error('refreshToken cookie missing');
  return match.split(';')[0];
}
