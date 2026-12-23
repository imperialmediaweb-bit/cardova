import { Card, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { RESERVED_USERNAMES } from './card.schema';

/** Leaves room for a "-NNN" suffix while staying under the 30-char username limit. */
const MAX_SLUG_LENGTH = 24;

/**
 * Generates a URL-safe, globally unique username by slugifying the base name
 * and appending a numeric suffix until no collision remains. The result always
 * satisfies updateCardSchema (3–30 chars, not reserved) so later saves succeed.
 * Call it in the transaction that creates the card: the address is held until it commits.
 */
export async function generateUniqueUsername(
  base: string,
  tx: Prisma.TransactionClient,
): Promise<string> {
  // Two people with the same name must not be handed the same free address at once.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('card-usernames'))`;

  let slug = base
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-$/, '');

  // Too-short slugs ("jo") would fail the 3-char minimum on save.
  if (slug.length < 3) slug = slug ? `${slug}-card` : 'user';

  let suffix = 0;
  // Bounded loop: practically resolves within a few iterations.
  while (suffix < 1000) {
    const candidate = suffix === 0 ? slug : `${slug}-${suffix}`;
    const taken =
      RESERVED_USERNAMES.includes(candidate) ||
      (await tx.card.findUnique({ where: { username: candidate } }));
    if (!taken) return candidate;
    suffix++;
  }
  // Extremely unlikely fallback — guarantees uniqueness via timestamp.
  return `${slug.slice(0, 16)}-${Date.now()}`;
}

/**
 * Runs fn in a transaction holding a per-user advisory lock, so concurrent
 * requests cannot bypass the card limit or create duplicate default cards.
 */
export function withUserCardLock<T>(
  userId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'cards:' + userId}))`;
      return fn(tx);
    },
    // Requests for the same user queue on the lock, so allow them time to take their turn.
    { maxWait: 10000, timeout: 15000 },
  );
}

/** Adds a card to an account, enforcing its plan's limit. Call it inside withUserCardLock. */
export async function createCardInPlan(
  tx: Prisma.TransactionClient,
  userId: string,
  displayName?: string,
  data: Partial<Prisma.CardUncheckedCreateInput> = {},
): Promise<Card> {
  const user = await tx.user.findUnique({ where: { id: userId }, include: { plan: true } });
  if (!user) throw new AppError('User not found', 404);

  const { name: planName, cardLimit } = user.plan;
  const count = await tx.card.count({ where: { userId } });
  if (cardLimit !== null && count >= cardLimit) {
    throw new AppError(
      `The ${planName} plan includes ${cardLimit} ${cardLimit === 1 ? 'card' : 'cards'}. Upgrade to add more.`,
      403,
    );
  }

  const name = displayName?.trim() || user.name;
  const username = await generateUniqueUsername(name, tx);
  return tx.card.create({ data: { ...data, userId, username, displayName: name } });
}
