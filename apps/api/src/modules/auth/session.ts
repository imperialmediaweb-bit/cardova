import crypto from 'crypto';
import type { CookieOptions, NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';
import { AppError } from '../../middleware/errorHandler';

/**
 * The session lives in cookies that scripts on the page cannot read. A third, readable cookie
 * holds a token the web app repeats in a header: another website can make the browser send the
 * cookies, but cannot read them, so it cannot send the header.
 */
const base: CookieOptions = {
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax',
};
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const ACCESS: CookieOptions = { ...base, httpOnly: true, path: '/api' };
const REFRESH: CookieOptions = { ...base, httpOnly: true, path: '/api/auth' };
const CSRF: CookieOptions = { ...base, httpOnly: false, path: '/' };

export const CSRF_HEADER = 'x-csrf-token';
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

/** Tied to the account, so it stays valid when the session is renewed in another tab. */
const csrfToken = (userId: string) =>
  crypto.createHmac('sha256', env.JWT_ACCESS_SECRET).update(`csrf:${userId}`).digest('hex');

export function setSession(
  res: Response,
  session: { accessToken: string; refreshToken: string; user: { id: string } },
): void {
  res.cookie('accessToken', session.accessToken, { ...ACCESS, maxAge: 15 * 60 * 1000 });
  res.cookie('refreshToken', session.refreshToken, { ...REFRESH, maxAge: WEEK_MS });
  res.cookie('csrfToken', csrfToken(session.user.id), { ...CSRF, maxAge: WEEK_MS });
}

export function clearSession(res: Response): void {
  res.clearCookie('accessToken', ACCESS);
  res.clearCookie('refreshToken', REFRESH);
  res.clearCookie('csrfToken', CSRF);
}

/** Requests that change something must carry the token when the session comes from a cookie. */
export function assertCsrf(req: Request, userId: string): void {
  if (SAFE_METHODS.includes(req.method)) return;
  const sent = Buffer.from(req.get(CSRF_HEADER) ?? '');
  const expected = Buffer.from(csrfToken(userId));
  if (sent.length !== expected.length || !crypto.timingSafeEqual(sent, expected)) {
    throw new AppError('This request could not be confirmed. Reload the page and try again.', 403);
  }
}

/** Signing in or out must start on this site, never on someone else's page. */
export function refuseOtherSites(req: Request, _res: Response, next: NextFunction): void {
  if (!SAFE_METHODS.includes(req.method) && req.get('sec-fetch-site') === 'cross-site') {
    throw new AppError('This request came from another website.', 403);
  }
  next();
}
