import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { hashToken } from '../../utils/tokenHash';
import { assertNotDemoAccount } from '../../utils/demoAccounts';
import { sendVerificationEmail } from '../../utils/email';
import { serializeSessionUser, sessionUserSelect } from '../auth/sessionUser';
import { releaseAccount } from '../company/members.service';
import { StripeService } from '../stripe/stripe.service';
import { UpdateProfileInput, ChangePasswordInput } from './settings.schema';

const SALT_ROUNDS = 12;

export class SettingsService {
  static async updateProfile(userId: string, data: UpdateProfileInput) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError('User not found', 404);

    if (data.email && data.email !== user.email) {
      assertNotDemoAccount(user.email);
      const existing = await prisma.user.findUnique({ where: { email: data.email } });
      if (existing) throw new AppError('Email already in use', 409);
    }

    const emailChanged = data.email && data.email !== user.email;
    let verifyToken: string | undefined;
    let verifyTokenExpiry: Date | undefined;
    if (emailChanged) {
      verifyToken = crypto.randomBytes(32).toString('hex');
      verifyTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.email !== undefined && { email: data.email }),
        ...(emailChanged &&
          verifyToken && {
            emailVerified: false,
            verifyToken: hashToken(verifyToken),
            verifyTokenExpiry,
          }),
      },
      select: sessionUserSelect,
    });

    if (emailChanged && verifyToken) {
      // Invalidate all sessions on email change for security
      await prisma.refreshToken.deleteMany({ where: { userId } });
      sendVerificationEmail(updated.email, verifyToken).catch((err) =>
        console.error('Verification email failed:', err.message),
      );
    }

    return serializeSessionUser(updated);
  }

  static async changePassword(userId: string, data: ChangePasswordInput) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError('User not found', 404);
    assertNotDemoAccount(user.email);

    const valid = await bcrypt.compare(data.currentPassword, user.password);
    if (!valid) throw new AppError('Current password is incorrect', 400);

    const hashed = await bcrypt.hash(data.newPassword, SALT_ROUNDS);
    await prisma.user.update({
      where: { id: userId },
      data: { password: hashed },
    });

    // Invalidate every session; the client signs in again with the new password
    await prisma.refreshToken.deleteMany({ where: { userId } });

    return { message: 'Password changed successfully' };
  }

  static async deleteAccount(userId: string, password: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError('User not found', 404);
    assertNotDemoAccount(user.email);

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) throw new AppError('Password is incorrect', 400);

    await StripeService.endForDeletedAccount(userId);
    // Delete user and all related data (cascades in Prisma)
    await prisma.$transaction(async (tx) => {
      await releaseAccount(tx, userId);
      await tx.user.delete({ where: { id: userId } });
    });

    return { message: 'Account deleted successfully' };
  }

  static async getSessions(userId: string) {
    const sessions = await prisma.refreshToken.findMany({
      where: { userId },
      select: { id: true, createdAt: true, expiresAt: true },
      orderBy: { createdAt: 'desc' },
    });

    return sessions.map((s) => ({
      id: s.id,
      createdAt: s.createdAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
    }));
  }

  static async revokeAllSessions(userId: string) {
    await prisma.refreshToken.deleteMany({ where: { userId } });
    return { message: 'All sessions revoked' };
  }
}
