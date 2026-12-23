import crypto from 'node:crypto';
import type { User } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { sendEmailChangeEmail, sendEmailChangeNotice } from '../../utils/email';
import { hashToken } from '../../utils/tokenHash';

const VALID_MS = 24 * 60 * 60 * 1000;

const isTaken = async (email: string, userId: string) =>
  (await prisma.user.count({ where: { email, id: { not: userId } } })) > 0;

/**
 * Starts moving an account to a new address. Nothing changes until the link sent there is
 * opened, so a typo cannot lock anyone out. The current address is told and can stop it.
 */
export async function requestEmailChange(user: User, newEmail: string) {
  if (await isTaken(newEmail, user.id)) throw new AppError('Email already in use', 409);

  const token = crypto.randomBytes(32).toString('hex');
  const cancelToken = crypto.randomBytes(32).toString('hex');
  try {
    await sendEmailChangeEmail(newEmail, token);
  } catch (err) {
    console.error('The email change link could not be sent:', (err as Error).message);
    throw new AppError('The confirmation email could not be sent. Please try again later.', 502);
  }
  await prisma.user.update({
    where: { id: user.id },
    data: {
      pendingEmail: newEmail,
      pendingEmailToken: hashToken(token),
      pendingEmailExpiry: new Date(Date.now() + VALID_MS),
      pendingEmailCancelToken: hashToken(cancelToken),
    },
  });
  sendEmailChangeNotice(user.email, newEmail, cancelToken).catch((err) =>
    console.error('The email change notice could not be sent:', err.message),
  );
}

/** Finishes the change. Null when the token does not belong to one. */
export async function confirmEmailChange(token: string) {
  const user = await prisma.user.findFirst({ where: { pendingEmailToken: hashToken(token) } });
  if (!user) return null;
  if (!user.pendingEmail) return { message: 'Email already confirmed. You can log in.' };
  if (!user.pendingEmailExpiry || user.pendingEmailExpiry < new Date()) {
    throw new AppError('This link has expired. Change your email again from Settings.', 400);
  }
  if (await isTaken(user.pendingEmail, user.id)) throw new AppError('Email already in use', 409);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      email: user.pendingEmail,
      emailVerified: true,
      pendingEmail: null,
      pendingEmailExpiry: null,
      pendingEmailCancelToken: null,
    },
  });
  return { message: `Your email is now ${user.pendingEmail}. Use it to log in from now on.` };
}

const CLEARED = {
  pendingEmail: null,
  pendingEmailToken: null,
  pendingEmailExpiry: null,
  pendingEmailCancelToken: null,
};

/** Stops the change from the signed-in account. */
export async function cancelEmailChange(userId: string) {
  await prisma.user.updateMany({
    where: { id: userId, pendingEmail: { not: null } },
    data: CLEARED,
  });
  return { message: 'Email change cancelled' };
}

/** Stops the change from the link sent to the current address. */
export async function cancelEmailChangeByToken(token: string) {
  const { count } = await prisma.user.updateMany({
    where: { pendingEmailCancelToken: hashToken(token) },
    data: CLEARED,
  });
  if (count === 0) {
    throw new AppError('This change was already cancelled or confirmed.', 400);
  }
  return { message: 'The email change was cancelled. Your current address stays in use.' };
}
