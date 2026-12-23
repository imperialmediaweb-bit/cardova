import { AppError } from '../middleware/errorHandler';

/** Public demo logins are shared by every visitor, so their credentials must stay intact. */
export const DEMO_EMAIL_DOMAIN = '@demo.cardova.app';

export function isDemoEmail(email: string): boolean {
  return email.toLowerCase().endsWith(DEMO_EMAIL_DOMAIN);
}

export function assertNotDemoAccount(email: string): void {
  if (isDemoEmail(email)) {
    throw new AppError(
      'This is a shared demo account. Create your own account to change login details.',
      403,
    );
  }
}
