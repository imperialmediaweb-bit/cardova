import crypto from 'crypto';

/** One-way hash for tokens persisted in the database (refresh, reset, verify). */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
