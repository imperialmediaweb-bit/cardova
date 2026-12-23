import { Eye, MousePointerClick, QrCode, Share2, TrendingUp } from 'lucide-react';
import type { AnalyticsData } from '../../api/analytics';
import ViewsChart from '../analytics/ViewsChart';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import StatTile from './StatTile';

interface AnalyticsPanelProps {
  analytics: AnalyticsData | undefined;
  viewsLast30: number;
  isLoading: boolean;
  onShare: () => void;
}

const percentOf = (part: number, total: number) =>
  total > 0 ? Math.round((part / total) * 100) : 0;

function Panel({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-5 lg:p-6">
      <h3 className={`text-base font-semibold text-zinc-100 ${hint ? 'mb-1' : 'mb-4'}`}>{title}</h3>
      {hint && <p className="text-xs text-zinc-500 mb-4">{hint}</p>}
      {children}
    </div>
  );
}

/** Where visitors came from and what they clicked, over the last 30 days. */
export default function AnalyticsPanel({
  analytics,
  viewsLast30,
  isLoading,
  onShare,
}: AnalyticsPanelProps) {
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="py-20 flex justify-center">
          <Spinner size="lg" />
        </div>
      </div>
    );
  }

  if (!analytics?.views?.length) {
    return (
      <div className="space-y-6">
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-12 text-center">
          <Eye className="w-10 h-10 text-zinc-700 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-zinc-300 mb-2">No views yet</h3>
          <p className="text-sm text-zinc-500 mb-6 max-w-sm mx-auto">
            Share your card to start tracking views. Your analytics will appear here.
          </p>
          <Button onClick={onShare} size="sm">
            <Share2 className="w-4 h-4 mr-2" />
            Share Your Card
          </Button>
        </div>
      </div>
    );
  }

  const clicksLast30 = analytics.clicks?.last30 ?? 0;

  return (
    <div className="space-y-6">
      {/* QR scans + link clicks */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatTile
          icon={QrCode}
          iconClass="text-brass-400"
          label="QR Scans — 30 Days"
          note={`${analytics.qrScans?.total ?? 0} all time`}
        >
          {analytics.qrScans?.last30 ?? 0}
        </StatTile>
        <StatTile
          icon={MousePointerClick}
          iconClass="text-green-400"
          label="Link Clicks — 30 Days"
          note={`${analytics.clicks?.total ?? 0} all time`}
        >
          {clicksLast30}
        </StatTile>
        <StatTile
          icon={TrendingUp}
          iconClass="text-amber-400"
          label="Click-through Rate"
          note="clicks per view, last 30 days"
        >
          {viewsLast30 > 0 ? `${percentOf(clicksLast30, viewsLast30)}%` : '—'}
        </StatTile>
      </div>

      <Panel title="Views — Last 30 Days">
        <ViewsChart data={analytics.views} />
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Traffic sources */}
        <Panel
          title="Traffic Sources"
          hint="How visitors reached this card in the last 30 days — QR codes, NFC tags and email signatures are tagged automatically"
        >
          {analytics.sources?.length ? (
            <div className="space-y-1">
              {analytics.sources.map((s) => {
                const pct = percentOf(s.count, viewsLast30);
                return (
                  <div
                    key={s.source}
                    className="py-2.5 px-3 rounded-lg hover:bg-zinc-800/50 transition-colors"
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-sm text-zinc-300 flex items-center gap-2">
                        {s.source === 'qr' && <QrCode className="w-3.5 h-3.5 text-brass-400" />}
                        {s.label}
                      </span>
                      <span className="text-sm font-medium text-zinc-400">
                        {s.count} <span className="text-zinc-600">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-brass-500/70 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-zinc-600 py-4">No visits in the last 30 days.</p>
          )}
        </Panel>

        {/* Link clicks */}
        <Panel title="Link Clicks" hint="What visitors tapped on your card in the last 30 days">
          {analytics.clicks?.items?.length ? (
            <div className="space-y-1">
              {analytics.clicks.items.map((c, i) => (
                <div
                  key={`${c.type}-${c.target}`}
                  className="flex items-center justify-between py-2.5 px-3 rounded-lg hover:bg-zinc-800/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs text-zinc-600 w-5 flex-shrink-0">{i + 1}.</span>
                    <div className="min-w-0">
                      <p className="text-sm text-zinc-300 truncate">{c.label}</p>
                      {c.target && <p className="text-[11px] text-zinc-600 truncate">{c.target}</p>}
                    </div>
                  </div>
                  <span className="text-sm font-medium text-zinc-400 flex-shrink-0 ml-3">
                    {c.count}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-600 py-4">
              No clicks yet. Clicks on social icons, custom links, Call/Email and Save Contact are
              counted here.
            </p>
          )}
        </Panel>
      </div>
      {analytics.topReferrers?.length > 0 && (
        <Panel title="Top Referrers">
          <div className="space-y-1">
            {analytics.topReferrers.map((ref, i) => (
              <div
                key={ref.referrer}
                className="flex items-center justify-between py-2.5 px-3 rounded-lg hover:bg-zinc-800/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xs text-zinc-600 w-5">{i + 1}.</span>
                  <span className="text-sm text-zinc-300">{ref.referrer || 'Direct'}</span>
                </div>
                <span className="text-sm font-medium text-zinc-400">{ref.count}</span>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
