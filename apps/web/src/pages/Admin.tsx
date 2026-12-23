import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Crown, DollarSign, Eye, Shield, TrendingUp, Users } from 'lucide-react';
import { adminApi } from '../api/admin';
import CompaniesPanel from '../components/admin/CompaniesPanel';
import CouponsPanel from '../components/admin/CouponsPanel';
import CustomersPanel from '../components/admin/CustomersPanel';
import PlansPanel from '../components/admin/PlansPanel';
import Navbar from '../components/layout/Navbar';
import Spinner from '../components/ui/Spinner';

const TABS = [
  { id: 'customers', label: 'Customers', Panel: CustomersPanel },
  { id: 'companies', label: 'Companies', Panel: CompaniesPanel },
  { id: 'plans', label: 'Plans', Panel: PlansPanel },
  { id: 'coupons', label: 'Coupons', Panel: CouponsPanel },
];

const formatMoney = (dollars: number) =>
  dollars.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

function StatCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-zinc-500">{label}</span>
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <p className="text-2xl font-bold text-zinc-100">{value}</p>
    </div>
  );
}

export default function Admin() {
  const [tab, setTab] = useState(TABS[0]);
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => adminApi.getStats().then((r) => r.data.data),
  });

  return (
    <>
      <Helmet>
        <title>Admin — Cardova</title>
      </Helmet>
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-red-500/20 flex items-center justify-center">
            <Shield className="w-5 h-5 text-red-400" />
          </div>
          <div>
            <h1 className="font-board text-3xl font-bold uppercase tracking-[0.06em] text-zinc-100">
              Admin Panel
            </h1>
            <p className="text-sm text-zinc-500">Manage plans, customers and revenue</p>
          </div>
        </div>

        {/* Stats */}
        {statsLoading ? (
          <Spinner size="lg" className="py-12" />
        ) : (
          stats && (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-4 gap-4 mb-8">
              <StatCard
                label="Total Users"
                value={stats.totalUsers}
                icon={Users}
                color="bg-blue-500/20 text-blue-400"
              />
              <StatCard
                label="Paid Users"
                value={stats.paidUsers}
                icon={Crown}
                color="bg-brass-500/20 text-brass-400"
              />
              <StatCard
                label="Total Cards"
                value={stats.totalCards}
                icon={BarChart3}
                color="bg-green-500/20 text-green-400"
              />
              <StatCard
                label="Total Views"
                value={stats.totalViews.toLocaleString()}
                icon={Eye}
                color="bg-purple-500/20 text-purple-400"
              />
              <StatCard
                label={`MRR (${stats.monthlySubscriptions} monthly)`}
                value={formatMoney(stats.mrr)}
                icon={TrendingUp}
                color="bg-green-500/20 text-green-400"
              />
              <StatCard
                label={`ARR (${stats.annualSubscriptions} yearly)`}
                value={formatMoney(stats.arr)}
                icon={TrendingUp}
                color="bg-brass-500/20 text-brass-400"
              />
              <StatCard
                label="Collected"
                value={`$${stats.totalRevenue.toFixed(0)}`}
                icon={DollarSign}
                color="bg-yellow-500/20 text-yellow-400"
              />
              <StatCard
                label="New (30d)"
                value={stats.newUsersLast30}
                icon={Users}
                color="bg-cyan-500/20 text-cyan-400"
              />
            </div>
          )
        )}

        <p className="-mt-5 mb-8 text-xs text-zinc-500">
          MRR is monthly recurring revenue and ARR is annual, both before discounts.
        </p>

        <div className="flex gap-1 p-1 bg-zinc-900 rounded-xl w-fit max-w-full overflow-x-auto mb-6 border border-zinc-800">
          {TABS.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item)}
              aria-pressed={tab.id === item.id}
              className={`px-5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                tab.id === item.id
                  ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <tab.Panel />
      </div>
    </>
  );
}
