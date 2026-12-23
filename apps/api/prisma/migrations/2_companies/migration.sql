-- Teams become company workspaces: employees with roles and permissions, company cards,
-- branding, departments and locations. Existing teams, members and invitations are kept.

ALTER TABLE "Card" ADD COLUMN     "companyId" TEXT,
ADD COLUMN     "memberId" TEXT;

CREATE TABLE "Company" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "website" TEXT NOT NULL DEFAULT '',
    "ownerId" TEXT NOT NULL,
    "logoUrl" TEXT,
    "primaryColor" TEXT,
    "cardTheme" TEXT,
    "applyBranding" BOOLEAN NOT NULL DEFAULT true,
    "suspended" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompanyMember" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL DEFAULT '',
    "role" TEXT NOT NULL DEFAULT 'employee',
    "permissions" TEXT[],
    "scope" TEXT NOT NULL DEFAULT 'company',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "departmentId" TEXT,
    "locationId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyMember_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompanyInvite" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "jobTitle" TEXT NOT NULL DEFAULT '',
    "role" TEXT NOT NULL DEFAULT 'employee',
    "permissions" TEXT[],
    "scope" TEXT NOT NULL DEFAULT 'company',
    "departmentId" TEXT,
    "locationId" TEXT,
    "cardId" TEXT,
    "linkTokenHash" TEXT,
    "emailTokenHash" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompanyInvite_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Department" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Location" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Company_ownerId_key" ON "Company"("ownerId");
CREATE UNIQUE INDEX "CompanyMember_userId_key" ON "CompanyMember"("userId");
CREATE INDEX "CompanyMember_companyId_idx" ON "CompanyMember"("companyId");
CREATE UNIQUE INDEX "CompanyInvite_linkTokenHash_key" ON "CompanyInvite"("linkTokenHash");
CREATE UNIQUE INDEX "CompanyInvite_emailTokenHash_key" ON "CompanyInvite"("emailTokenHash");
CREATE INDEX "CompanyInvite_email_idx" ON "CompanyInvite"("email");
CREATE UNIQUE INDEX "CompanyInvite_companyId_email_key" ON "CompanyInvite"("companyId", "email");
CREATE UNIQUE INDEX "Department_companyId_name_key" ON "Department"("companyId", "name");
CREATE UNIQUE INDEX "Location_companyId_name_key" ON "Location"("companyId", "name");
CREATE INDEX "Card_companyId_idx" ON "Card"("companyId");
CREATE INDEX "Card_memberId_idx" ON "Card"("memberId");
ALTER TABLE "Card" ADD CONSTRAINT "Card_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Card" ADD CONSTRAINT "Card_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CompanyMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Company" ADD CONSTRAINT "Company_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyMember" ADD CONSTRAINT "CompanyMember_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyMember" ADD CONSTRAINT "CompanyMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyMember" ADD CONSTRAINT "CompanyMember_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CompanyMember" ADD CONSTRAINT "CompanyMember_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CompanyInvite" ADD CONSTRAINT "CompanyInvite_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyInvite" ADD CONSTRAINT "CompanyInvite_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CompanyInvite" ADD CONSTRAINT "CompanyInvite_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CompanyInvite" ADD CONSTRAINT "CompanyInvite_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Department" ADD CONSTRAINT "Department_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Location" ADD CONSTRAINT "Location_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "Company" ("id", "name", "ownerId", "createdAt", "updatedAt")
SELECT "id", "name", "ownerId", "createdAt", "updatedAt" FROM "Team";

INSERT INTO "CompanyMember" ("id", "companyId", "userId", "name", "role", "permissions", "updatedAt")
SELECT 'cm_' || md5(u."id"), t."id", u."id", u."name", 'owner', '{}', CURRENT_TIMESTAMP
FROM "Team" t JOIN "User" u ON u."id" = t."ownerId";

INSERT INTO "CompanyMember" ("id", "companyId", "userId", "name", "role", "permissions", "updatedAt")
SELECT 'cm_' || md5(u."id"), u."teamId", u."id", u."name", 'employee',
       ARRAY['edit_card', 'view_analytics', 'manage_leads'], CURRENT_TIMESTAMP
FROM "User" u WHERE u."teamId" IS NOT NULL
ON CONFLICT ("userId") DO NOTHING;

INSERT INTO "CompanyInvite" ("id", "companyId", "email", "name", "permissions", "expiresAt", "createdAt")
SELECT i."id", i."teamId", lower(u."email"), u."name",
       ARRAY['edit_card', 'view_analytics', 'manage_leads'],
       CURRENT_TIMESTAMP + INTERVAL '14 days', i."createdAt"
FROM "TeamInvite" i JOIN "User" u ON u."id" = i."userId"
ON CONFLICT ("companyId", "email") DO NOTHING;

DROP TABLE "TeamInvite";
ALTER TABLE "User" DROP COLUMN "teamId";
DROP TABLE "Team";

-- Turbo adds administrators and departments; Business adds locations and advanced permissions.
UPDATE "Plan" SET "features" = "features" || ARRAY['multi_admin', 'departments']
WHERE "id" IN ('turbo', 'business') AND NOT "features" && ARRAY['multi_admin', 'departments'];
UPDATE "Plan" SET "features" = "features" || ARRAY['locations', 'advanced_permissions']
WHERE "id" = 'business' AND NOT "features" && ARRAY['locations', 'advanced_permissions'];
