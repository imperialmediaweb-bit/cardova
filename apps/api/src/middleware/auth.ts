import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwt';
import { prisma } from '../config/prisma';
import { assertCsrf } from '../modules/auth/session';
import { AppError } from './errorHandler';

export interface AuthUser {
  userId: string;
  email: string;
  features: string[];
  aiCreditsUsed: number;
  role: string;
}

declare global {
  // Express types can only be extended through its global namespace.
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const authMiddleware = async (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  const bearer = header?.startsWith('Bearer ') ? header.slice(7) : null;
  const token = bearer ?? (req.cookies?.accessToken as string | undefined);
  if (!token) {
    throw new AppError('Authentication required', 401);
  }

  const payload = verifyAccessToken(token);
  if (!payload) {
    throw new AppError('Invalid or expired token', 401);
  }
  if (!bearer) assertCsrf(req, payload.userId);

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      email: true,
      plan: { select: { features: true } },
      aiCreditsUsed: true,
      role: true,
    },
  });

  if (!user) {
    throw new AppError('User not found', 401);
  }

  req.user = {
    userId: user.id,
    email: user.email,
    features: user.plan.features,
    aiCreditsUsed: user.aiCreditsUsed,
    role: user.role,
  };

  next();
};
