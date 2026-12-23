import type { Prisma } from '@prisma/client';

/**
 * Cards visitors can open: published, within the plan, and for company cards,
 * neither the company suspended nor the employee deactivated.
 */
export const onlineCardWhere = {
  isPublished: true,
  overLimit: false,
  AND: [
    { OR: [{ companyId: null }, { companyRecord: { suspended: false } }] },
    { OR: [{ memberId: null }, { member: { active: true } }] },
  ],
} satisfies Prisma.CardWhereInput;
