import { useQuery } from '@tanstack/react-query';
import { CreditCard, Eye, MessageSquare, MousePointerClick, Users } from 'lucide-react';
import { companyApi, type Company } from '../../api/company';
import { canManage } from '../../lib/company';
import ViewsChart from '../analytics/ViewsChart';
import StatTile from '../dashboard/StatTile';
import Spinner from '../ui/Spinner';
import Section, { EmptyNote } from './Section';

/** Company numbers at a glance and how each employee's card is doing. */
export default function OverviewTab({ company }: { company: Company }) {
  const allowed = canManage(company, 'view_analytics');
  const { data, isLoading } = useQuery({
    queryKey: ['company', 'analytics'],
    queryFn: companyApi.getAnalytics,
    enabled: allowed,
  });
  const { plan, counts } = company;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatTile icon={Users} iconClass="text-brass-400" label="People" note="in your workspace">
          {counts?.employees ?? 0}
        </StatTile>
        <StatTile
          icon={CreditCard}
          iconClass="text-brass-400"
          label="Card slots"
          note={plan ? `${plan.name} plan` : ''}
        >
          {plan?.slotsUsed ?? 0}
          <span className="text-sm text-zinc-500"> / {plan?.cardLimit ?? 'unlimited'}</span>
        </StatTile>
        {data && (
          <>
            <StatTile
              icon={Eye}
              iconClass="text-green-400"
              label="Views, 30 days"
              note={`${data.totals.totalViews} all time`}
            >
              {data.totals.views}
            </StatTile>
            <StatTile
              icon={MousePointerClick}
              iconClass="text-green-400"
              label="Clicks, 30 days"
              note="on links and buttons"
            >
              {data.totals.clicks}
            </StatTile>
            <StatTile
              icon={MessageSquare}
              iconClass="text-amber-400"
              label="Leads, 30 days"
              note="from all company cards"
            >
              {data.totals.leads}
            </StatTile>
          </>
        )}
      </div>

      {isLoading && <Spinner size="lg" className="py-12" />}
      {data && (
        <>
          <Section title="Views, last 30 days">
            <ViewsChart data={data.days} />
          </Section>
          <Section title="Results by employee" hint="Last 30 days, best first">
            {data.cards.length === 0 ? (
              <EmptyNote>Create your first company card to see results here.</EmptyNote>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-zinc-500 border-b border-zinc-800">
                      <th className="py-2 pr-4 font-medium">Card</th>
                      <th className="py-2 px-3 font-medium text-right">Views</th>
                      <th className="py-2 px-3 font-medium text-right">Clicks</th>
                      <th className="py-2 pl-3 font-medium text-right">Leads</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800">
                    {data.cards.map((card) => (
                      <tr key={card.id}>
                        <td className="py-3 pr-4">
                          <p className="text-zinc-200">{card.employee ?? card.displayName}</p>
                          <p className="text-xs text-zinc-500">
                            /{card.username}
                            {card.department && ` · ${card.department}`}
                            {!card.employee && ' · unassigned'}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-zinc-200">
                          {card.views}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-zinc-400">
                          {card.clicks}
                        </td>
                        <td className="py-3 pl-3 text-right tabular-nums text-zinc-400">
                          {card.leads}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>
        </>
      )}
      {!allowed && (
        <Section title="Analytics">
          <EmptyNote>The owner has not given you access to company analytics.</EmptyNote>
        </Section>
      )}
    </div>
  );
}
