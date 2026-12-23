import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { Feature, hasFeature } from '../plans/features';
import { COMPANY_WIDE, type AdminPermission, type EmployeePermission } from './permissions';

const memberInclude = {
  company: { include: { owner: { select: { id: true, name: true, email: true, plan: true } } } },
} satisfies Prisma.CompanyMemberInclude;

type Membership = Prisma.CompanyMemberGetPayload<{ include: typeof memberInclude }>;

/** Matches nothing; used when an admin's department or location was removed. */
const NOTHING = { id: '' };

/**
 * The signed-in person inside their company. Every company query goes through one,
 * so a request can only ever reach the company the person belongs to.
 */
export class CompanyActor {
  constructor(readonly member: Membership) {}

  get company() {
    return this.member.company;
  }

  get companyId() {
    return this.member.companyId;
  }

  get isOwner() {
    return this.member.role === 'owner';
  }

  /** The owner's plan includes the feature. */
  has(feature: Feature) {
    return hasFeature(this.company.owner.plan, feature);
  }

  /** The workspace is usable: not suspended, and paid for by the owner's plan. */
  get isOpen() {
    return !this.company.suspended && this.has('teams');
  }

  get isManager() {
    return this.isOwner || (this.member.role === 'admin' && this.has('multi_admin'));
  }

  canManage(permission: AdminPermission) {
    if (this.isOwner) return true;
    if (this.isScoped && COMPANY_WIDE.includes(permission)) return false;
    return this.isManager && this.member.permissions.includes(permission);
  }

  canOnOwnCards(permission: EmployeePermission) {
    if (this.isOwner) return true;
    // An admin can look after their own card without permission to manage everyone's.
    if (this.member.role === 'admin') return permission !== 'publish_card';
    return this.member.permissions.includes(permission);
  }

  /** Limited to one department or location. Kept even if the plan later loses the feature. */
  get isScoped() {
    return !this.isOwner && this.member.scope !== 'company';
  }

  /** The people this manager may see. */
  get memberWhere(): Prisma.CompanyMemberWhereInput {
    return { companyId: this.companyId, ...(this.isScoped && this.scopeFilter()) };
  }

  /** The company cards this manager may see. */
  get cardWhere(): Prisma.CardWhereInput {
    return { companyId: this.companyId, ...(this.isScoped && { member: this.scopeFilter() }) };
  }

  /** The invitations this manager may see. */
  get inviteWhere(): Prisma.CompanyInviteWhereInput {
    return { companyId: this.companyId, ...(this.isScoped && this.scopeFilter()) };
  }

  /** The department or location new people must get when the manager is limited to it. */
  scopeFilter(): { departmentId: string } | { locationId: string } | { id: string } {
    const { scope, departmentId, locationId } = this.member;
    if (scope === 'department' && departmentId) return { departmentId };
    if (scope === 'location' && locationId) return { locationId };
    return NOTHING;
  }
}

/** The person's place in a company, or null. Deactivated employees have none. */
export async function findActor(userId: string): Promise<CompanyActor | null> {
  const member = await prisma.companyMember.findUnique({
    where: { userId },
    include: memberInclude,
  });
  return member?.active ? new CompanyActor(member) : null;
}

export async function requireActor(userId: string): Promise<CompanyActor> {
  const actor = await findActor(userId);
  if (!actor) throw new AppError('You are not part of a company', 404);
  return actor;
}

/** Loads the person and checks that they may do this in an open workspace. */
export async function requireManager(
  userId: string,
  permission?: AdminPermission,
  feature?: Feature,
): Promise<CompanyActor> {
  const actor = await requireActor(userId);
  if (actor.company.suspended) {
    throw new AppError('This company is suspended. Contact support.', 403);
  }
  if (!actor.has('teams') || (feature && !actor.has(feature))) {
    throw new AppError("The company's plan does not include this. Upgrade to use it.", 403);
  }
  if (!actor.isManager || (permission && !actor.canManage(permission))) {
    throw new AppError('You do not have permission to do this', 403);
  }
  return actor;
}

export async function requireOwner(userId: string): Promise<CompanyActor> {
  const actor = await requireActor(userId);
  if (!actor.isOwner) throw new AppError('Only the company owner can do this', 403);
  return actor;
}
