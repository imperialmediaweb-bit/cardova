import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { toCsv } from '../../utils/csv';
import { CompanyActor, requireManager } from './actor';
import type { LeadFilter } from './company.schema';

const PAGE_SIZE = 20;

const leadInclude = {
  card: {
    select: { id: true, displayName: true, username: true, member: { select: { name: true } } },
  },
} satisfies Prisma.LeadInclude;

function leadWhere(actor: CompanyActor, filter: Omit<LeadFilter, 'page'>): Prisma.LeadWhereInput {
  const contains = { contains: filter.search, mode: 'insensitive' as const };
  return {
    card: { AND: [actor.cardWhere, ...(filter.cardId ? [{ id: filter.cardId }] : [])] },
    ...(filter.unread === 'true' && { isRead: false }),
    ...(filter.search && {
      OR: [{ name: contains }, { email: contains }, { phone: contains }, { message: contains }],
    }),
  };
}

/** Leads collected by every company card the manager may see. */
export class CompanyLeadsService {
  static async list(userId: string, { page, ...filter }: LeadFilter) {
    const actor = await requireManager(userId, 'manage_leads');
    const where = leadWhere(actor, filter);
    const [leads, total, unread] = await Promise.all([
      prisma.lead.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: leadInclude,
      }),
      prisma.lead.count({ where }),
      prisma.lead.count({ where: { ...leadWhere(actor, {}), isRead: false } }),
    ]);
    return { leads, total, unread, page, pages: Math.ceil(total / PAGE_SIZE) };
  }

  static async exportCsv(userId: string, filter: Omit<LeadFilter, 'page'>) {
    const actor = await requireManager(userId, 'manage_leads');
    const leads = await prisma.lead.findMany({
      where: leadWhere(actor, filter),
      orderBy: { createdAt: 'desc' },
      include: leadInclude,
    });
    return toCsv([
      ['Date', 'Name', 'Email', 'Phone', 'Message', 'Card', 'Employee', 'Status'],
      ...leads.map((lead) => [
        lead.createdAt.toISOString(),
        lead.name,
        lead.email,
        lead.phone,
        lead.message,
        lead.card.username,
        lead.card.member?.name ?? '',
        lead.isRead ? 'Read' : 'New',
      ]),
    ]);
  }

  static async setRead(userId: string, leadId: string, isRead: boolean) {
    const actor = await requireManager(userId, 'manage_leads');
    const { count } = await prisma.lead.updateMany({
      where: { id: leadId, ...leadWhere(actor, {}) },
      data: { isRead },
    });
    if (count === 0) throw new AppError('Lead not found', 404);
    return { id: leadId, isRead };
  }

  static async remove(userId: string, leadId: string) {
    const actor = await requireManager(userId, 'manage_leads');
    const { count } = await prisma.lead.deleteMany({
      where: { id: leadId, ...leadWhere(actor, {}) },
    });
    if (count === 0) throw new AppError('Lead not found', 404);
    return { message: 'Lead deleted' };
  }
}
