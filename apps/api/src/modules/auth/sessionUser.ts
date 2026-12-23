import type { Prisma } from '@prisma/client';

/** Account fields the web app receives, including what the plan allows. */
export const sessionUserSelect = {
  id: true,
  email: true,
  pendingEmail: true,
  name: true,
  role: true,
  aiCreditsUsed: true,
  createdAt: true,
  plan: { select: { id: true, name: true, cardLimit: true, features: true } },
} satisfies Prisma.UserSelect;

type SessionUser = Prisma.UserGetPayload<{ select: typeof sessionUserSelect }>;

export const serializeSessionUser = ({
  id,
  email,
  pendingEmail,
  name,
  role,
  aiCreditsUsed,
  createdAt,
  plan,
}: SessionUser) => ({
  id,
  email,
  /** New address still waiting to be confirmed. */
  pendingEmail,
  name,
  role,
  aiCreditsUsed,
  createdAt: createdAt.toISOString(),
  plan: {
    id: plan.id,
    name: plan.name,
    cardLimit: plan.cardLimit,
    features: plan.features,
  },
});
