import { Request, Response } from 'express';
import { z } from 'zod';
import { AuthService } from './auth.service';
import { cancelEmailChangeByToken } from './emailChange';
import { ACCOUNT_ATTEMPTS, countAttempt } from './throttle';
import { clearSession, setSession } from './session';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from './auth.schema';

export class AuthController {
  static async register(req: Request, res: Response) {
    const data = registerSchema.parse(req.body);
    const result = await AuthService.register(data, req.ip);
    res.status(201).json({ success: true, ...result });
  }

  static async verifyEmail(req: Request, res: Response) {
    const token = req.query.token as string;
    if (!token) {
      return res.status(400).json({ success: false, message: 'Token is required' });
    }
    const result = await AuthService.verifyEmail(token);
    res.json({ success: true, ...result });
  }

  static async cancelEmailChange(req: Request, res: Response) {
    const { token } = z.object({ token: z.string().min(1) }).parse(req.body);
    res.json({ success: true, ...(await cancelEmailChangeByToken(token)) });
  }

  static async login(req: Request, res: Response) {
    const data = loginSchema.parse(req.body);
    const result = await AuthService.login(data, req.ip);

    setSession(res, result);

    res.json({ success: true, data: { user: result.user } });
  }

  static async refresh(req: Request, res: Response) {
    const refreshToken = req.cookies?.refreshToken;
    if (!refreshToken) {
      return res.status(401).json({ success: false, message: 'No refresh token' });
    }

    const result = await AuthService.refresh(refreshToken);

    setSession(res, result);

    res.json({ success: true, data: { user: result.user } });
  }

  static async logout(req: Request, res: Response) {
    const refreshToken = req.cookies?.refreshToken;
    if (refreshToken) {
      await AuthService.logout(refreshToken);
    }
    clearSession(res);
    res.json({ success: true, message: 'Logged out successfully' });
  }

  static async resendVerification(req: Request, res: Response) {
    const { email } = forgotPasswordSchema.parse(req.body); // reuse email-only schema
    await countAttempt('reset', email, ACCOUNT_ATTEMPTS);
    const result = await AuthService.resendVerification(email);
    res.json({ success: true, ...result });
  }

  static async forgotPassword(req: Request, res: Response) {
    const { email } = forgotPasswordSchema.parse(req.body);
    // Counted for every address, so the answer does not reveal which accounts exist.
    await countAttempt('reset', email, ACCOUNT_ATTEMPTS);
    const result = await AuthService.forgotPassword(email);
    res.json({ success: true, ...result });
  }

  static async resetPassword(req: Request, res: Response) {
    const data = resetPasswordSchema.parse(req.body);
    const result = await AuthService.resetPassword(data.token, data.password);
    res.json({ success: true, ...result });
  }

  static async me(req: Request, res: Response) {
    const result = await AuthService.getMe(req.user!.userId);
    res.json({ success: true, data: result });
  }
}
