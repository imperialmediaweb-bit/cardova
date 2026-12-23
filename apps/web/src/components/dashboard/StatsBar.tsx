import { Link } from 'react-router-dom';
import { ArrowRight, Crown, Eye, Globe, Sparkles, TrendingUp } from 'lucide-react';
import type { AnalyticsData } from '../../api/analytics';
import StatTile from './StatTile';

interface StatsBarProps {
  analytics: AnalyticsData | undefined;
  viewsLast30: number;
  unlimitedAi: boolean;
  /** Accounts on the Free plan get a link to the plans. */
  showUpgrade: boolean;
}

/** Headline numbers for the card, plus a link to the plans on Free accounts. */
export default function StatsBar({
  analytics,
  viewsLast30,
  unlimitedAi,
  showUpgrade,
}: StatsBarProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatTile icon={Eye} iconClass="text-brass-400" label="Total Views">
        {(analytics?.total || 0).toLocaleString()}
      </StatTile>
      <StatTile icon={TrendingUp} iconClass="text-green-400" label="Last 30 Days">
        {viewsLast30.toLocaleString()}
      </StatTile>
      <StatTile
        icon={Globe}
        iconClass="text-amber-400"
        label="Top Source"
        valueClass="text-sm font-bold text-zinc-100 truncate"
      >
        {analytics?.topReferrers?.[0]?.referrer || 'Direct'}
      </StatTile>
      {showUpgrade ? (
        <Link
          to="/billing"
          className="p-4 bg-gradient-to-br from-brass-500/10 to-brass-500/[0.03] border border-brass-500/30 rounded-xl text-left hover:from-brass-500/20 hover:to-brass-500/[0.06] transition-all group"
        >
          <div className="flex items-center gap-2 mb-1">
            <Crown className="w-4 h-4 text-brass-400" />
            <span className="text-xs text-brass-400/70">Upgrade</span>
          </div>
          <p className="text-sm font-bold text-brass-300 flex items-center gap-1">
            See plans
            <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
          </p>
        </Link>
      ) : (
        <StatTile icon={Sparkles} iconClass="text-brass-300" label="AI Credits">
          {unlimitedAi ? 'Unlimited' : '10 included'}
        </StatTile>
      )}
    </div>
  );
}
