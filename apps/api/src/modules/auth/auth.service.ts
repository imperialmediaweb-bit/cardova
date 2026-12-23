import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { prisma } from '../../config/prisma';
import { signAccessToken, signRefreshToken } from '../../utils/jwt';
import { emailQueue } from '../../jobs/emailQueue';
import { sendVerificationEmail, sendPasswordResetEmail, sendWelcomeEmail } from '../../utils/email';
import { AppError } from '../../middleware/errorHandler';
import { hashToken } from '../../utils/tokenHash';
import { isDemoEmail } from '../../utils/demoAccounts';
import { RegisterInput, LoginInput } from './auth.schema';

const SALT_ROUNDS = 12;

export class AuthService {
  static async register(data: RegisterInput) {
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

    // Send email via queue if Redis available, otherwise send directly
    if (emailQueue) {
      await emailQueue.add({ type: 'verify', email: user.email, token: verifyToken });
    } else {
      await sendVerificationEmail(user.email, verifyToken);
    }

    return { message: 'Account created. Check your email to verify.' };
  }

  static async verifyEmail(token: string) {
    const user = await prisma.user.findFirst({ where: { verifyToken: hashToken(token) } });
    if (!user) {
      throw new AppError('Invalid verification token', 400);
    }

    if (user.emailVerified) {
      return { message: 'Email is already verified.' };
    }

    if (user.verifyTokenExpiry && user.verifyTokenExpiry < new Date()) {
      throw new AppError('Verification link has expired. Please request a new one.', 400);
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true, verifyToken: null, verifyTokenExpiry: null },
    });

    // Send welcome email (fire and forget)
    sendWelcomeEmail(user.email, user.name).catch(() => {});

    return { message: 'Email verified successfully. You can now log in.' };
  }

  static async login(data: LoginInput) {
    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (!user) {
      throw new AppError('Invalid email or password', 401);
    }

    const validPassword = await bcrypt.compare(data.password, user.password);
    if (!validPassword) {
      throw new AppError('Invalid email or password', 401);
    }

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
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        isPro: user.isPro,
        aiCreditsUsed: user.aiCreditsUsed,
        createdAt: user.createdAt.toISOString(),
      },
    };
  }

  static async refresh(refreshToken: string) {
    const storedToken = await prisma.refreshToken.findUnique({
      where: { token: hashToken(refreshToken) },
      include: { user: true },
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
      user: {
        id: storedToken.user.id,
        email: storedToken.user.email,
        name: storedToken.user.name,
        role: storedToken.user.role,
        isPro: storedToken.user.isPro,
        aiCreditsUsed: storedToken.user.aiCreditsUsed,
        createdAt: storedToken.user.createdAt.toISOString(),
      },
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

    // Send email via queue if Redis available, otherwise send directly
    if (emailQueue) {
      await emailQueue.add({ type: 'reset', email: user.email, token: resetToken });
    } else {
      await sendPasswordResetEmail(user.email, resetToken);
    }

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

    if (emailQueue) {
      await emailQueue.add({ type: 'verify', email: user.email, token: verifyToken });
    } else {
      await sendVerificationEmail(user.email, verifyToken);
    }

    return {
      message: 'If that email exists and is unverified, a new verification link has been sent.',
    };
  }

  static async getMe(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isPro: true,
        aiCreditsUsed: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    return {
      ...user,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
