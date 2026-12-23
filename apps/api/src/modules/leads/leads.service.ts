import type { Card, Lead } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { findAccessibleCard } from '../card/cardAccess';
import { onlineCardWhere } from '../card/online';
import { isDemoEmail } from '../../utils/demoAccounts';
import { sendNewLeadEmail } from '../../utils/email';
import { dispatchCardWebhook } from '../../utils/webhooks';

/**
 * Who hears about a new lead: the employee holding a company card, if they may see its leads,
 * otherwise the owner of the account the card is in.
 */
async function notifyNewLead(card: Card, lead: Lead) {
  const [owner, member] = await Promise.all([
    prisma.user.findUnique({ where: { id: card.userId }, select: { email: true } }),
    card.memberId
      ? prisma.companyMember.findUnique({
          where: { id: card.memberId },
          select: { permissions: true, user: { select: { email: true } } },
        })
      : null,
  ]);
  const holder = member?.permissions.includes('manage_leads') ? member.user : null;
  const email = (holder ?? owner)?.email;
  // Demo inboxes do not exist, and anyone can post to a demo card.
  if (!email || isDemoEmail(email)) return;
  await sendNewLeadEmail(email, card.displayName, lead);
}

export class LeadsService {
  /** Resolves the target card, defaulting to the user's first card. */
  private static resolveCard(userId: string, cardId?: string) {
    return findAccessibleCard(userId, cardId, 'leads');
  }

  // Submit lead (public - no auth needed)
  static async submitLead(
    username: string,
    data: { name: string; email: string; phone?: string; message?: string },
  ) {
    const card = await prisma.card.findFirst({ where: { ...onlineCardWhere, username } });
    if (!card || !card.leadFormEnabled) {
      throw new AppError('Card not found or lead form not enabled', 404);
    }
    const lead = await prisma.lead.create({
      data: {
        cardId: card.id,
        name: data.name,
        email: data.email,
        phone: data.phone || '',
        message: data.message || '',
      },
    });
    dispatchCardWebhook(card, 'lead.created', { lead, cardUsername: username });
    notifyNewLead(card, lead).catch((err) =>
      console.error('The new lead email could not be sent:', err.message),
    );
    return lead;
  }

  // Get leads for authenticated user
  static async getLeads(userId: string, page: number = 1, limit: number = 20, cardId?: string) {
    const card = await this.resolveCard(userId, cardId);
    const [leads, total] = await Promise.all([
      prisma.lead.findMany({
        where: { cardId: card.id },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.lead.count({ where: { cardId: card.id } }),
    ]);
    const unread = await prisma.lead.count({ where: { cardId: card.id, isRead: false } });
    return { leads, total, unread, pages: Math.ceil(total / limit), page };
  }

  // Mark lead as read
  static async markRead(userId: string, leadId: string, cardId?: string) {
    const card = await this.resolveCard(userId, cardId);
    const lead = await prisma.lead.findFirst({ where: { id: leadId, cardId: card.id } });
    if (!lead) throw new AppError('Lead not found', 404);
    return prisma.lead.update({ where: { id: leadId }, data: { isRead: true } });
  }

  // Mark all as read
  static async markAllRead(userId: string, cardId?: string) {
    const card = await this.resolveCard(userId, cardId);
    await prisma.lead.updateMany({
      where: { cardId: card.id, isRead: false },
      data: { isRead: true },
    });
    return { message: 'All leads marked as read' };
  }

  // Delete lead
  static async deleteLead(userId: string, leadId: string, cardId?: string) {
    const card = await this.resolveCard(userId, cardId);
    const lead = await prisma.lead.findFirst({ where: { id: leadId, cardId: card.id } });
    if (!lead) throw new AppError('Lead not found', 404);
    await prisma.lead.delete({ where: { id: leadId } });
    return { message: 'Lead deleted' };
  }

  // Get lead stats
  static async getStats(userId: string, cardId?: string) {
    const card = await this.resolveCard(userId, cardId);
    const total = await prisma.lead.count({ where: { cardId: card.id } });
    const unread = await prisma.lead.count({ where: { cardId: card.id, isRead: false } });
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const last30 = await prisma.lead.count({
      where: { cardId: card.id, createdAt: { gte: thirtyDaysAgo } },
    });
    return { total, unread, last30 };
  }
}
