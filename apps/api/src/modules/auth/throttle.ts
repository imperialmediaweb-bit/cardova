import type { AuthThrottle } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { hashToken } from '../../utils/tokenHash';

/** Attempts allowed for one account in a window; an IP address, shared by an office, gets more. */
export const ACCOUNT_ATTEMPTS = 5;
export const WINDOW_MS = 15 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

type Scope = 'login' | 'login-ip' | 'register' | 'register-ip' | 'reset';

const keyOf = (scope: Scope, id: string) => hashToken(`${scope}:${id.trim().toLowerCase()}`);

/** 15 minutes, then 30, 60 and so on, up to a day. */
export const blockLength = (strikes: number) =>
  Math.min(WINDOW_MS * 2 ** Math.max(0, strikes - 1), DAY_MS);

function refuse(scope: Scope, until: Date): never {
  const seconds = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 1000));
  const minutes = Math.ceil(seconds / 60);
  const wait =
    minutes < 60
      ? `${minutes} minute${minutes === 1 ? '' : 's'}`
      : `${Math.ceil(minutes / 60)} hour${minutes <= 60 ? '' : 's'}`;
  const reset = scope === 'login' ? ', or reset your password to sign in now' : '';
  throw new AppError(`Too many attempts. Try again in ${wait}${reset}.`, 429, seconds);
}

/** Refuses with 429 while blocked, without counting an attempt. */
export async function assertNotBlocked(scope: Scope, id: string): Promise<void> {
  const entry = await prisma.authThrottle.findUnique({ where: { key: keyOf(scope, id) } });
  if (entry?.blockedUntil && entry.blockedUntil > new Date()) refuse(scope, entry.blockedUntil);
}

/**
 * Counts an attempt before it is carried out, so parallel guesses cannot slip through.
 * Refuses with 429 once the limit is passed. `onFirstBlock` runs when that first happens.
 */
export async function countAttempt(
  scope: Scope,
  id: string,
  limit: number,
  onFirstBlock?: () => void,
): Promise<void> {
  const key = keyOf(scope, id);
  const { entry, blockedNow } = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
    const now = new Date();
    const old = await tx.authThrottle.findUnique({ where: { key } });
    if (old?.blockedUntil && old.blockedUntil > now) return { entry: old, blockedNow: false };

    const quietFor = old ? now.getTime() - old.updatedAt.getTime() : Infinity;
    const strikes = quietFor > DAY_MS ? 0 : old!.strikes;
    const sameWindow =
      !!old && !old.blockedUntil && now.getTime() - old.windowStart.getTime() < WINDOW_MS;
    const attempts = (sameWindow ? old.attempts : 0) + 1;
    const blocked = attempts > limit;
    const data: Omit<AuthThrottle, 'key' | 'updatedAt'> = {
      attempts,
      strikes: blocked ? strikes + 1 : strikes,
      windowStart: sameWindow ? old.windowStart : now,
      blockedUntil: blocked ? new Date(now.getTime() + blockLength(strikes + 1)) : null,
    };
    const saved = await tx.authThrottle.upsert({
      where: { key },
      create: { key, ...data },
      update: data,
    });
    return { entry: saved, blockedNow: blocked };
  });

  if (blockedNow && entry.strikes === 1) onFirstBlock?.();
  if (entry.blockedUntil && entry.blockedUntil > new Date()) refuse(scope, entry.blockedUntil);
}

/** The person proved who they are: forget the earlier mistakes. */
export async function clearAttempts(scope: Scope, id: string): Promise<void> {
  await prisma.authThrottle.deleteMany({ where: { key: keyOf(scope, id) } });
}

/** Entries older than two days no longer matter. */
export async function removeOldAttempts(): Promise<void> {
  await prisma.authThrottle.deleteMany({
    where: { updatedAt: { lt: new Date(Date.now() - 2 * DAY_MS) } },
  });
}
