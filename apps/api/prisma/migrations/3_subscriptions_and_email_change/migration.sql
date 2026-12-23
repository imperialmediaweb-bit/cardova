-- Every Stripe subscription is kept, so none can be charged without showing up here.
DROP INDEX "Subscription_userId_key";
CREATE INDEX "Subscription_userId_idx" ON "Subscription"("userId");
ALTER TABLE "Subscription" ADD COLUMN "failedInvoiceId" TEXT;

-- A new email address waits here until it is confirmed.
ALTER TABLE "User" ADD COLUMN "pendingEmail" TEXT,
ADD COLUMN "pendingEmailToken" TEXT,
ADD COLUMN "pendingEmailExpiry" TIMESTAMP(3),
ADD COLUMN "pendingEmailCancelToken" TEXT;
