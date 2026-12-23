import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { CompanyActor, requireManager } from './actor';
import type { UpdateMemberInput } from './company.schema';
import { cleanPermissions, defaultPermissions } from './permissions';

export const memberSelect = {
  id: true,
  name: true,
  jobTitle: true,
  role: true,
  permissions: true,
  scope: true,
  active: true,
  createdAt: true,
  user: { select: { email: true } },
  department: { select: { id: true, name: true } },
  location: { select: { id: true, name: true } },
  cards: {
    select: { id: true, username: true, displayName: true },
    orderBy: { createdAt: 'asc' as const },
  },
} satisfies Prisma.CompanyMemberSelect;

export const serializeMember = ({
  user,
  ...member
}: Prisma.CompanyMemberGetPayload<{ select: typeof memberSelect }>) => ({
  ...member,
  email: user.email,
});

/**
 * Takes a person out of the company. Their company cards become unassigned and go
 * offline, ready to be given to someone else. Their own account and cards are untouched.
 */
export async function releaseMember(tx: Prisma.TransactionClient, memberId: string) {
  await tx.card.updateMany({
    where: { memberId },
    data: { memberId: null, isPublished: false },
  });
  await tx.companyMember.delete({ where: { id: memberId } });
}

/**
 * Deletes a workspace. Its cards stay in the owner's account; those made for
 * employees go offline, so nobody is shown as working there anymore.
 */
export async function closeCompany(tx: Prisma.TransactionClient, companyId: string) {
  await tx.card.updateMany({
    where: { companyId, OR: [{ memberId: null }, { member: { role: { not: 'owner' } } }] },
    data: { isPublished: false },
  });
  await tx.card.updateMany({ where: { companyId }, data: { companyId: null, memberId: null } });
  await tx.company.delete({ where: { id: companyId } });
}

/** Closes a person's place in their company, or their whole company, before their account goes. */
export async function releaseAccount(tx: Prisma.TransactionClient, userId: string) {
  const member = await tx.companyMember.findUnique({ where: { userId } });
  if (member?.role === 'owner') await closeCompany(tx, member.companyId);
  else if (member) await releaseMember(tx, member.id);
}

/** Makes sure the account can join or open a company; a deactivated place is given up. */
export async function leaveInactive(tx: Prisma.TransactionClient, userId: string) {
  const member = await tx.companyMember.findUnique({ where: { userId } });
  if (member?.active) throw new AppError('You are already part of a company', 409);
  if (member) await releaseMember(tx, member.id);
}

interface PlacementInput {
  role?: string;
  permissions?: string[];
  scope?: string;
  departmentId?: string | null;
  locationId?: string | null;
}

interface Placement {
  role: string;
  permissions: string[];
  scope: string;
  departmentId: string | null;
  locationId: string | null;
}

/**
 * Works out a person's role, permissions, department and location, checking that the
 * plan includes them and that the manager may hand them out.
 */
export async function resolvePlacement(
  actor: CompanyActor,
  input: PlacementInput,
  current?: Placement,
): Promise<Placement> {
  const role = input.role ?? current?.role ?? 'employee';
  const roleChanged = role !== (current?.role ?? 'employee');
  if (role === 'admin' && !actor.isOwner) {
    throw new AppError('Only the owner can manage administrators', 403);
  }
  if (role === 'admin' && roleChanged && !actor.has('multi_admin')) {
    throw new AppError('Your plan does not include more administrators', 403);
  }

  const inherited = current && !roleChanged ? current.permissions : defaultPermissions(role);
  const permissions = input.permissions ? cleanPermissions(role, input.permissions) : inherited;
  let scope = input.scope ?? current?.scope ?? 'company';
  if (role !== 'admin') scope = 'company';

  if (role === 'admin' && !actor.has('advanced_permissions')) {
    const customised =
      scope !== (current?.scope ?? 'company') || permissions.join() !== inherited.join();
    if (customised) {
      throw new AppError('Your plan does not include advanced permissions', 403);
    }
  }

  const placement: Placement = {
    role,
    permissions,
    scope,
    departmentId:
      input.departmentId === undefined ? (current?.departmentId ?? null) : input.departmentId,
    locationId: input.locationId === undefined ? (current?.locationId ?? null) : input.locationId,
  };
  // A manager limited to one department or location can only place people there.
  if (actor.isScoped) {
    const limit = actor.scopeFilter();
    if ('id' in limit) throw new AppError('Your department or location no longer exists', 403);
    Object.assign(placement, limit);
  }

  const { companyId } = actor;
  const { departmentId, locationId } = placement;
  if (departmentId && departmentId !== current?.departmentId) {
    if (!actor.has('departments')) {
      throw new AppError('Your plan does not include departments', 403);
    }
    if (!(await prisma.department.findFirst({ where: { id: departmentId, companyId } }))) {
      throw new AppError('Department not found', 404);
    }
  }
  if (locationId && locationId !== current?.locationId) {
    if (!actor.has('locations')) throw new AppError('Your plan does not include locations', 403);
    if (!(await prisma.location.findFirst({ where: { id: locationId, companyId } }))) {
      throw new AppError('Location not found', 404);
    }
  }
  if (scope === 'department' && !departmentId) {
    throw new AppError('Choose the department this administrator manages', 400);
  }
  if (scope === 'location' && !locationId) {
    throw new AppError('Choose the location this administrator manages', 400);
  }
  return placement;
}

export class MembersService {
  /** Anyone managing the workspace needs the names; the details depend on their permissions. */
  static async list(userId: string) {
    const actor = await requireManager(userId);
    const members = await prisma.companyMember.findMany({
      where: actor.memberWhere,
      orderBy: { createdAt: 'asc' },
      select: memberSelect,
    });
    return members.map(serializeMember);
  }

  /** Loads an employee the manager may change. Administrators are the owner's to manage. */
  private static async editable(actor: CompanyActor, memberId: string) {
    const member = await prisma.companyMember.findFirst({
      where: { AND: [actor.memberWhere, { id: memberId }] },
    });
    if (!member) throw new AppError('Employee not found', 404);
    if (member.role === 'admin' && !actor.isOwner) {
      throw new AppError('Only the owner can manage administrators', 403);
    }
    if (member.role === 'owner' && !actor.isOwner) {
      throw new AppError('The owner cannot be changed', 403);
    }
    return member;
  }

  static async update(userId: string, memberId: string, input: UpdateMemberInput) {
    const actor = await requireManager(userId, 'manage_employees');
    const member = await MembersService.editable(actor, memberId);
    const { name, jobTitle, active } = input;

    if (member.role === 'owner') {
      if (active === false) throw new AppError('The owner cannot be deactivated', 400);
      const { departmentId, locationId } = await resolvePlacement(
        actor,
        { departmentId: input.departmentId, locationId: input.locationId },
        { ...member, role: 'employee' },
      );
      await prisma.companyMember.update({
        where: { id: member.id },
        data: { name, jobTitle, departmentId, locationId },
      });
    } else {
      const placement = await resolvePlacement(actor, input, member);
      await prisma.companyMember.update({
        where: { id: member.id },
        data: { name, jobTitle, active, ...placement },
      });
    }
    const updated = await prisma.companyMember.findUniqueOrThrow({
      where: { id: member.id },
      select: memberSelect,
    });
    return serializeMember(updated);
  }

  static async remove(userId: string, memberId: string) {
    const actor = await requireManager(userId, 'manage_employees');
    const member = await MembersService.editable(actor, memberId);
    if (member.role === 'owner') throw new AppError('The owner cannot be removed', 400);
    await prisma.$transaction((tx) => releaseMember(tx, member.id));
    return { message: 'Employee removed' };
  }
}
