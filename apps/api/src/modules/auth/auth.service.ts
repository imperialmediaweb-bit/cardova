import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { serializeSessionUser, sessionUserSelect } from './sessionUser';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { signAccessToken, signRefreshToken } from '../../utils/jwt';
import { emailQueue } from '../../jobs/emailQueue';
import {
  sendLoginBlockedEmail,
  sendPasswordChangedEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
  sendWelcomeEmail,
} from '../../utils/email';
import { AppError } from '../../middleware/errorHandler';
import { hashToken } from '../../utils/tokenHash';
import { isDemoEmail } from '../../utils/demoAccounts';
import { RegisterInput, LoginInput } from './auth.schema';
import { confirmEmailChange } from './emailChange';
import { ACCOUNT_ATTEMPTS, assertNotBlocked, clearAttempts, countAttempt } from './throttle';

const SALT_ROUNDS = 12;

/**
 * Sends an account email, through the queue when Redis is available. Problems are logged and
 * returned, never thrown: an error only for real accounts would reveal which addresses exist.
 */
async function deliver(type: 'verify' | 'reset', email: string, token: string): Promise<boolean> {
  try {
    if (emailQueue) await emailQueue.add({ type, email, token });
    else if (type === 'verify') await sendVerificationEmail(email, token);
    else await sendPasswordResetEmail(email, token);
    return true;
  } catch (err) {
    console.error(`The ${type} email could not be sent:`, (err as Error).message);
    return false;
  }
}

export class AuthService {
  static async register(data: RegisterInput, ip = 'unknown') {
    await countAttempt('register-ip', ip, env.AUTH_RATE_LIMIT_MAX);
    await countAttempt('register', data.email, ACCOUNT_ATTEMPTS);
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      throw new AppError('Email already registered', 409);
    }

    const hashedPassword = await bcrypt.hash(data.password, SALT_ROUNDS);
    const verifyToken = crypto.randomBytes(32).toString('hex');
    const verifyTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

    const user = await prisma.user.create({
      data: {
        email: data.email,
        password: hashedPassword,
        name: data.name,
        verifyToken: hashToken(verifyToken),
        verifyTokenExpiry,
      },
    });

    // The account exists now, so a mail problem is reported without failing the sign-up.
    const emailed = await deliver('verify', user.email, verifyToken);
    return emailed
      ? { message: 'Account created. Check your email to verify.', emailed }
      : { message: 'Account created, but the email could not be sent.', emailed };
  }

  static async verifyEmail(token: string) {
    const user = await prisma.user.findFirst({ where: { verifyToken: hashToken(token) } });
    if (!user) {
      const changed = await confirmEmailChange(token);
      if (changed) return changed;
      throw new AppError('Invalid verification token', 400);
    }

    // The token is kept after use, so opening the link again is not an error.
    if (user.emailVerified) {
      return { message: 'Email already confirmed. You can log in.' };
    }

    if (user.verifyTokenExpiry && user.verifyTokenExpiry < new Date()) {
      throw new AppError('Verification link has expired. Please request a new one.', 400);
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true, verifyTokenExpiry: null },
    });

    // Send welcome email (fire and forget)
    sendWelcomeEmail(user.email, user.name).catch(() => {});

    return { message: 'Email verified successfully. You can now log in.' };
  }

  static async login(data: LoginInput, ip = 'unknown') {
    await assertNotBlocked('login-ip', ip);
    const user = await prisma.user.findUnique({
      where: { email: data.email },
      include: { plan: true },
    });
    // The demo passwords are public, so blocking those accounts would only lock out visitors.
    const limited = !isDemoEmail(data.email);
    if (limited) {
      await countAttempt('login', data.email, ACCOUNT_ATTEMPTS, () => {
        if (!user) return;
        sendLoginBlockedEmail(user.email, user.name).catch((err) =>
          console.error('The blocked sign-in notice could not be sent:', err.message),
        );
      });
    }

    if (!user || !(await bcrypt.compare(data.password, user.password))) {
      await countAttempt('login-ip', ip, env.AUTH_RATE_LIMIT_MAX);
      throw new AppError('Invalid email or password', 401);
    }
    if (limited) await clearAttempts('login', data.email);

    if (!user.emailVerified) {
      throw new AppError('Please verify your email before logging in', 403);
    }

    const tokenPayload = { userId: user.id, email: user.email };
    const accessToken = signAccessToken(tokenPayload);
    const refreshTokenValue = signRefreshToken(tokenPayload);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await prisma.refreshToken.create({
      data: {
        token: hashToken(refreshTokenValue),
        userId: user.id,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken: refreshTokenValue,
      user: serializeSessionUser(user),
    };
  }

  static async refresh(refreshToken: string) {
    const storedToken = await prisma.refreshToken.findUnique({
      where: { token: hashToken(refreshToken) },
      include: { user: { include: { plan: true } } },
    });

    if (!storedToken || storedToken.expiresAt < new Date()) {
      if (storedToken) {
        await prisma.refreshToken.deleteMany({ where: { id: storedToken.id } });
      }
      throw new AppError('Invalid or expired refresh token', 401);
    }

    // Rotate: delete old, create new. A concurrent refresh with the same token loses the race.
    const { count } = await prisma.refreshToken.deleteMany({ where: { id: storedToken.id } });
    if (count === 0) {
      throw new AppError('Invalid or expired refresh token', 401);
    }

    const tokenPayload = { userId: storedToken.user.id, email: storedToken.user.email };
    const newAccessToken = signAccessToken(tokenPayload);
    const newRefreshToken = signRefreshToken(tokenPayload);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await prisma.refreshToken.create({
      data: {
        token: hashToken(newRefreshToken),
        userId: storedToken.user.id,
        expiresAt,
      },
    });

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      user: serializeSessionUser(storedToken.user),
    };
  }

  static async logout(refreshToken: string) {
    await prisma.refreshToken.deleteMany({ where: { token: hashToken(refreshToken) } });
    return { message: 'Logged out successfully' };
  }

  static async forgotPassword(email: string) {
    const user = await prisma.user.findUnique({ where: { email } });
    // Always return success to prevent email enumeration. Shared demo logins are never reset.
    if (!user || isDemoEmail(user.email)) {
      return { message: 'If that email exists, a reset link has been sent.' };
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpiry = new Date(Date.now() + 3600000); // 1 hour

    await prisma.user.update({
      where: { id: user.id },
      data: { resetToken: hashToken(resetToken), resetTokenExpiry },
    });

    await deliver('reset', user.email, resetToken);

    return { message: 'If that email exists, a reset link has been sent.' };
  }

  static async resetPassword(token: string, newPassword: string) {
    const user = await prisma.user.findFirst({
      where: {
        resetToken: hashToken(token),
        resetTokenExpiry: { gt: new Date() },
      },
    });

    if (!user) {
      throw new AppError('Invalid or expired reset token', 400);
    }

    const hashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        resetToken: null,
        resetTokenExpiry: null,
      },
    });

    // Invalidate all refresh tokens
    await prisma.refreshToken.deleteMany({ where: { userId: user.id } });
    // The owner has the mailbox: whoever was guessing no longer blocks them.
    await clearAttempts('login', user.email);

    sendPasswordChangedEmail(user.email, user.name).catch((err) =>
      console.error('The password notice could not be sent:', err.message),
    );

    return { message: 'Password reset successfully. You can now log in.' };
  }

  static async resendVerification(email: string) {
    const user = await prisma.user.findUnique({ where: { email } });
    // Always return success to prevent email enumeration
    if (!user || user.emailVerified) {
      return {
        message: 'If that email exists and is unverified, a new verification link has been sent.',
      };
    }

    const verifyToken = crypto.randomBytes(32).toString('hex');
    const verifyTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h
    await prisma.user.update({
      where: { id: user.id },
      data: { verifyToken: hashToken(verifyToken), verifyTokenExpiry },
    });

    await deliver('verify', user.email, verifyToken);

    return {
      message: 'If that email exists and is unverified, a new verification link has been sent.',
    };
  }

  static async getMe(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: sessionUserSelect,
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    return serializeSessionUser(user);
  }
}
