import { prisma } from '../../config/prisma';
import { requireManager } from './actor';

const DAYS = 30;

/** Results of every company card the manager may see, over the last 30 days. */
export class CompanyAnalyticsService {
  static async get(userId: string) {
    const actor = await requireManager(userId, 'view_analytics');
    const cards = await prisma.card.findMany({
      where: actor.cardWhere,
      select: {
        id: true,
        username: true,
        displayName: true,
        member: { select: { name: true, department: { select: { name: true } } } },
      },
    });
    const ids = cards.map((card) => card.id);
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - (DAYS - 1));

    const byCard = { by: ['cardId' as const], _count: { _all: true as const } };
    const [totals, views, clicks, leads, daily] = await Promise.all([
      prisma.cardView.groupBy({ ...byCard, where: { cardId: { in: ids } } }),
      prisma.cardView.groupBy({
        ...byCard,
        where: { cardId: { in: ids }, viewedAt: { gte: since } },
      }),
      prisma.cardClick.groupBy({
        ...byCard,
        where: { cardId: { in: ids }, clickedAt: { gte: since } },
      }),
      prisma.lead.groupBy({
        ...byCard,
        where: { cardId: { in: ids }, createdAt: { gte: since } },
      }),
      prisma.$queryRaw<{ day: string; count: number }[]>`
        SELECT to_char("viewedAt", 'YYYY-MM-DD') AS day, count(*)::int AS count
        FROM "CardView" WHERE "cardId" = ANY(${ids}) AND "viewedAt" >= ${since}
        GROUP BY 1`,
    ]);

    const counter = (rows: { cardId: string; _count: { _all: number } }[]) => {
      const counts = new Map(rows.map((row) => [row.cardId, row._count._all]));
      return (cardId: string) => counts.get(cardId) ?? 0;
    };
    const [allViews, recentViews, recentClicks, recentLeads] = [totals, views, clicks, leads].map(
      counter,
    );
    const perDay = new Map(daily.map((row) => [row.day, row.count]));

    const rows = cards
      .map((card) => ({
        id: card.id,
        username: card.username,
        displayName: card.displayName,
        employee: card.member?.name ?? null,
        department: card.member?.department?.name ?? null,
        totalViews: allViews(card.id),
        views: recentViews(card.id),
        clicks: recentClicks(card.id),
        leads: recentLeads(card.id),
      }))
      .sort((a, b) => b.views - a.views || b.totalViews - a.totalViews);
    const sum = (key: 'views' | 'clicks' | 'leads' | 'totalViews') =>
      rows.reduce((total, row) => total + row[key], 0);

    return {
      totals: {
        views: sum('views'),
        clicks: sum('clicks'),
        leads: sum('leads'),
        totalViews: sum('totalViews'),
      },
      days: Array.from({ length: DAYS }, (_, i) => {
        const date = new Date(since);
        date.setUTCDate(date.getUTCDate() + i);
        const day = date.toISOString().slice(0, 10);
        return { date: day, count: perDay.get(day) ?? 0 };
      }),
      cards: rows,
    };
  }
}
