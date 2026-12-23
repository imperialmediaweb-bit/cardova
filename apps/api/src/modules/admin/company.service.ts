import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import {
  closeCompany,
  memberSelect,
  releaseMember,
  serializeMember,
} from '../company/members.service';

const PAGE_SIZE = 20;

const companySelect = {
  id: true,
  name: true,
  website: true,
  suspended: true,
  createdAt: true,
  owner: {
    select: {
      id: true,
      name: true,
      email: true,
      plan: { select: { name: true, cardLimit: true } },
    },
  },
  _count: { select: { members: true, cards: true, invites: true } },
} satisfies Prisma.CompanySelect;

const serialize = ({
  _count,
  ...company
}: Prisma.CompanyGetPayload<{ select: typeof companySelect }>) => ({ ...company, ..._count });

/** Every company on the site, for the admin panel. */
export class AdminCompanyService {
  static async list(page: number, search?: string) {
    const contains = { contains: search, mode: 'insensitive' as const };
    const where: Prisma.CompanyWhereInput = search
      ? { OR: [{ name: contains }, { owner: { name: contains } }, { owner: { email: contains } }] }
      : {};
    const [companies, total] = await Promise.all([
      prisma.company.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: companySelect,
      }),
      prisma.company.count({ where }),
    ]);
    return {
      companies: companies.map(serialize),
      total,
      page,
      pages: Math.ceil(total / PAGE_SIZE),
    };
  }

  static async get(id: string) {
    const company = await prisma.company.findUnique({
      where: { id },
      select: {
        ...companySelect,
        members: { select: memberSelect, orderBy: { createdAt: 'asc' } },
        cards: {
          select: {
            id: true,
            username: true,
            displayName: true,
            isPublished: true,
            overLimit: true,
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!company) throw new AppError('Company not found', 404);
    const { members, cards, ...rest } = company;
    const leads = await prisma.lead.count({ where: { card: { companyId: id } } });
    return {
      ...serialize(rest),
      leads,
      employeeList: members.map(serializeMember),
      cardList: cards,
    };
  }

  static async update(id: string, data: { name?: string; suspended?: boolean }) {
    const { count } = await prisma.company.updateMany({ where: { id }, data });
    if (count === 0) throw new AppError('Company not found', 404);
    return AdminCompanyService.get(id);
  }

  static async remove(id: string) {
    await AdminCompanyService.get(id);
    await prisma.$transaction((tx) => closeCompany(tx, id));
    return { message: 'Company deleted' };
  }

  private static async employee(companyId: string, memberId: string) {
    const member = await prisma.companyMember.findFirst({ where: { id: memberId, companyId } });
    if (!member) throw new AppError('Employee not found', 404);
    if (member.role === 'owner') throw new AppError('The owner cannot be changed here', 400);
    return member;
  }

  static async setEmployeeActive(companyId: string, memberId: string, active: boolean) {
    const member = await AdminCompanyService.employee(companyId, memberId);
    await prisma.companyMember.update({ where: { id: member.id }, data: { active } });
    return AdminCompanyService.get(companyId);
  }

  static async removeEmployee(companyId: string, memberId: string) {
    const member = await AdminCompanyService.employee(companyId, memberId);
    await prisma.$transaction((tx) => releaseMember(tx, member.id));
    return AdminCompanyService.get(companyId);
  }
}
