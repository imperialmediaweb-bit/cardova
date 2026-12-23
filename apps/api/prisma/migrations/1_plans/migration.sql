-- Subscription plans, editable from the admin panel. Prices are in cents; a NULL limit means unlimited.
CREATE TABLE "Plan" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "monthlyPrice" INTEGER NOT NULL DEFAULT 0,
    "annualPrice" INTEGER NOT NULL DEFAULT 0,
    "cardLimit" INTEGER,
    "features" TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Plan_pkey" PRIMARY KEY ("id")
);

INSERT INTO "Plan" ("id", "name", "description", "monthlyPrice", "annualPrice", "cardLimit", "features", "sortOrder") VALUES
  ('free', 'Free', 'One card, for as long as you like', 0, 0, 1, '{}', 0),
  ('plus', 'Plus', 'For people with more than one role', 999, 9999, 10, '{premium_themes,unlimited_ai,bio_improve,custom_domain,teams,white_label,no_badge}', 1),
  ('turbo', 'Turbo', 'For growing teams', 2999, 29999, 30, '{premium_themes,unlimited_ai,bio_improve,custom_domain,teams,white_label,no_badge}', 2),
  ('business', 'Business', 'For companies without limits', 4999, 49999, NULL, '{premium_themes,unlimited_ai,bio_improve,custom_domain,teams,white_label,no_badge}', 3);

ALTER TABLE "Plan" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- Everyone gets a plan: former Pro accounts keep their 10 cards on Plus.
ALTER TABLE "User" ADD COLUMN "planId" TEXT NOT NULL DEFAULT 'free';
UPDATE "User" SET "planId" = 'plus' WHERE "isPro";
ALTER TABLE "User" DROP COLUMN "isPro";
ALTER TABLE "User" ADD CONSTRAINT "User_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "User_planId_idx" ON "User"("planId");

-- Cards above the plan's limit stay in the account but are not shown publicly.
ALTER TABLE "Card" ADD COLUMN "overLimit" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "Subscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "interval" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "currentPeriodEnd" TIMESTAMP(3) NOT NULL,
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Subscription_userId_key" ON "Subscription"("userId");
CREATE INDEX "Subscription_planId_idx" ON "Subscription"("planId");
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Payments are now recorded per paid invoice, renewals included.
ALTER TABLE "Payment" RENAME COLUMN "stripeSessionId" TO "stripeId";
ALTER INDEX "Payment_stripeSessionId_key" RENAME TO "Payment_stripeId_key";
