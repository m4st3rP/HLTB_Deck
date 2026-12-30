import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  AppView,
  GameEntry,
  LibraryAnalytics,
  LibraryDrilldownFilter,
  SavedCsvMeta,
} from '../types/hltb';
import { formatDuration, formatHoursDecimal } from '../utils/csvParser';
import { STATUS_COLORS } from '../utils/statusTheme';

interface OverviewViewProps {
  analytics: LibraryAnalytics;
  csvMeta: SavedCsvMeta;
  onSelectGame: (game: GameEntry) => void;
  onDrilldownLibrary: (filter: LibraryDrilldownFilter) => void;
  onNavigate: (view: AppView) => void;
}

export function OverviewView({
  analytics,
  csvMeta,
  onSelectGame,
  onDrilldownLibrary,
  onNavigate,
}: OverviewViewProps) {
  const [platformMetric, setPlatformMetric] = useState<'count' | 'hours' | 'finishRate'>('count');
  const [showAllPlatforms, setShowAllPlatforms] = useState(false);
  const [spotlightTab, setSpotlightTab] = useState<'gems' | 'slogs'>('gems');

  const sortedPlatforms = [...analytics.platformBreakdown]
    .filter((p) => (platformMetric === 'finishRate' ? p.finishRatePercent !== null : true))
    .sort((a, b) => {
      if (platformMetric === 'count') return b.totalGames - a.totalGames;
      if (platformMetric === 'hours') return b.totalSeconds - a.totalSeconds;
      const diff = (b.finishRatePercent ?? -1) - (a.finishRatePercent ?? -1);
      return diff !== 0 ? diff : b.completedGames - a.completedGames;
    });

  const visiblePlatforms = showAllPlatforms
    ? sortedPlatforms
    : sortedPlatforms.slice(0, 10);

  const maxPlatformValue =
    platformMetric === 'finishRate'
      ? 100
      : Math.max(
          1,
          ...visiblePlatforms.map((p) =>
            platformMetric === 'count' ? p.totalGames : p.totalSeconds
          )
        );

  const bestLengthBucket = [...analytics.lengthVsRatingBuckets]
    .filter((b) => b.averageRating !== null && b.ratedCount > 0)
    .sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0))[0];

  const maxStorefrontCount = Math.max(
    1,
    ...analytics.storefrontBreakdown.map((s) => s.totalGames)
  );

  const maxRatingBucket = Math.max(
    1,
    ...analytics.ratingHistogram.map((b) => b.count)
  );

  return (
    <div className="space-y-8">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#2D364A] pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F1F5F9]">
            Memory Card Overview
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B8]">
            <span>{csvMeta.fileName}</span>
            <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
            <span className="font-mono tabular-nums">
              {analytics.totalEntries.toLocaleString()} entries ({analytics.uniqueTitles.toLocaleString()} unique titles)
            </span>
            <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
            <span>Saved locally in browser</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('next-game')}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#F5A623] bg-[#1A1F2B] border border-[#F5A623]/60 hover:bg-[#232A3A] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <span>Decide Next Game ({analytics.pureBacklogCount + analytics.pausedCount})</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Primary KPI Strip */}
      <section aria-label="Key library metrics" className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="console-panel p-4">
          <div className="text-xs text-[#94A3B8]">Total Playtime</div>
          <div className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#F1F5F9] tabular-nums">
            {formatHoursDecimal(analytics.totalPlaytimeSeconds)}
          </div>
          <div className="mt-1 text-xs text-[#64748B] font-mono tabular-nums">
            {Math.round(analytics.totalPlaytimeSeconds / 86400)} days logged
          </div>
        </div>

        <div className="console-panel p-4">
          <div className="text-xs text-[#94A3B8]">Completed</div>
          <div className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-emerald-400 tabular-nums">
            {analytics.completedCount}
          </div>
          <div className="mt-1 text-xs text-[#94A3B8] font-mono tabular-nums">
            {analytics.completionRatePercent}% finish rate vs retired
          </div>
        </div>

        <div className="console-panel p-4">
          <div className="text-xs text-[#94A3B8]">Backlog &amp; Paused</div>
          <div className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#F5A623] tabular-nums">
            {analytics.pureBacklogCount + analytics.pausedCount}
          </div>
          <div className="mt-1 text-xs text-[#94A3B8] font-mono tabular-nums">
            {analytics.pureBacklogCount} backlog · {analytics.pausedCount} paused
          </div>
        </div>

        <div className="console-panel p-4">
          <div className="text-xs text-[#94A3B8]">Average Score</div>
          <div className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#F1F5F9] tabular-nums">
            {analytics.averageRating !== null ? `${analytics.averageRating}` : '—'}
          </div>
          <div className="mt-1 text-xs text-[#94A3B8] font-mono tabular-nums">
            {analytics.ratedCount} rated · {analytics.unratedCount} unrated
          </div>
        </div>

        <div className="console-panel p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-[#94A3B8]">Currently Playing</div>
          <div className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-sky-400 tabular-nums">
            {analytics.playingCount}
          </div>
          <div className="mt-1 text-xs text-[#94A3B8] font-mono tabular-nums">
            {analytics.retiredCount} retired · {analytics.unsureCount} unsure
          </div>
        </div>
      </section>

      {/* Status Distribution Strip */}
      <section aria-labelledby="status-heading" className="console-panel p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-4">
          <h2 id="status-heading" className="text-lg font-bold text-[#F1F5F9]">
            Library Status Breakdown
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Mutually exclusive primary status (Paused games are separated from unstarted Backlog). Click any status to inspect.
          </p>
        </div>

        {/* Stacked proportional hardware bar */}
        <div
          className="h-4 w-full flex overflow-hidden bg-[#11141B] border border-[#2D364A]"
          role="img"
          aria-label="Proportional status breakdown bar"
        >
          {analytics.statusBreakdown.map((item) => {
            if (item.count === 0) return null;
            return (
              <div
                key={item.status}
                style={{
                  width: `${item.sharePercent}%`,
                  backgroundColor: STATUS_COLORS[item.status].hex,
                }}
                title={`${item.status}: ${item.count} (${item.sharePercent}%)`}
                className="h-full border-r border-[#11141B] last:border-r-0 transition-opacity hover:opacity-85"
              />
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {analytics.statusBreakdown.map((item) => {
            const theme = STATUS_COLORS[item.status];
            return (
              <button
                key={item.status}
                type="button"
                onClick={() => onDrilldownLibrary({ status: item.status })}
                className="text-left p-3 bg-[#141822] border border-[#2D364A] hover:border-[#3E4B66] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F5A623]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-semibold ${theme.text}`}>{item.status}</span>
                  <span className="font-mono text-xs text-[#64748B] tabular-nums">
                    {item.sharePercent}%
                  </span>
                </div>
                <div className="mt-1.5 font-mono text-xl font-semibold text-[#F1F5F9] tabular-nums">
                  {item.count}
                </div>
                <div className="mt-1 text-xs text-[#94A3B8] font-mono tabular-nums">
                  {formatHoursDecimal(item.totalSeconds)}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main 2-Column Analytics Split: Platforms + Ratings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Platform Breakdown (7 cols) */}
        <section
          aria-labelledby="platform-heading"
          className="console-panel p-5 sm:p-6 lg:col-span-7 flex flex-col"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 id="platform-heading" className="text-lg font-bold text-[#F1F5F9]">
                Platform Breakdown
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Click any platform to filter the Library table
              </p>
            </div>

            <div className="inline-flex bg-[#11141B] border border-[#2D364A] p-0.5">
              <button
                type="button"
                onClick={() => setPlatformMetric('count')}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  platformMetric === 'count'
                    ? 'bg-[#232A3A] text-[#F5A623]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                By Games
              </button>
              <button
                type="button"
                onClick={() => setPlatformMetric('hours')}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  platformMetric === 'hours'
                    ? 'bg-[#232A3A] text-[#F5A623]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                By Hours
              </button>
              <button
                type="button"
                onClick={() => setPlatformMetric('finishRate')}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  platformMetric === 'finishRate'
                    ? 'bg-[#232A3A] text-[#F5A623]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                Finish Rate
              </button>
            </div>
          </div>

          <div className="space-y-2.5 flex-1">
            {visiblePlatforms.map((p) => {
              const val =
                platformMetric === 'count'
                  ? p.totalGames
                  : platformMetric === 'hours'
                    ? p.totalSeconds
                    : (p.finishRatePercent ?? 0);
              const pct =
                val === 0 ? 0 : Math.max(2, Math.round((val / maxPlatformValue) * 100));
              return (
                <button
                  key={p.platform}
                  type="button"
                  onClick={() => onDrilldownLibrary({ platform: p.platform })}
                  className="w-full text-left group py-1.5 px-2 -mx-2 hover:bg-[#232A3A]/70 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F5A623]"
                >
                  <div className="flex items-baseline justify-between gap-3 text-xs mb-1">
                    <span className="font-medium text-[#F1F5F9] group-hover:text-[#F5A623] transition-colors truncate">
                      {p.platform}
                    </span>
                    <span className="font-mono text-[#94A3B8] tabular-nums whitespace-nowrap shrink-0">
                      {platformMetric === 'count' ? (
                        <>
                          <strong className="text-[#F1F5F9]">{p.totalGames}</strong> games
                          <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                          {formatHoursDecimal(p.totalSeconds)}
                        </>
                      ) : platformMetric === 'hours' ? (
                        <>
                          <strong className="text-[#F1F5F9]">
                            {formatHoursDecimal(p.totalSeconds)}
                          </strong>
                          <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                          {p.totalGames} games
                        </>
                      ) : (
                        <>
                          <strong className="text-emerald-400">
                            {p.finishRatePercent}%
                          </strong>
                          <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                          {p.completedGames} beat / {p.retiredGames} ret
                        </>
                      )}
                      {platformMetric !== 'finishRate' && p.averageRating !== null && (
                        <>
                          <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                          Avg {p.averageRating}
                        </>
                      )}
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-[#11141B] border border-[#2D364A]">
                    <div
                      className={`h-full transition-colors ${
                        platformMetric === 'finishRate'
                          ? 'bg-emerald-500/80 group-hover:bg-emerald-400'
                          : 'bg-[#F5A623]/85 group-hover:bg-[#F5A623]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {sortedPlatforms.length > 10 && (
            <div className="mt-4 pt-3 border-t border-[#2D364A]">
              <button
                type="button"
                onClick={() => setShowAllPlatforms((prev) => !prev)}
                className="text-xs font-medium text-[#F5A623] hover:text-[#FBBF49] cursor-pointer"
              >
                {showAllPlatforms
                  ? 'Show top 10 platforms'
                  : `Show all ${sortedPlatforms.length} platforms`}
              </button>
            </div>
          )}
        </section>

        {/* Rating Distribution + 100-Score Showcase (5 cols) */}
        <section
          aria-labelledby="ratings-heading"
          className="console-panel p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-baseline justify-between gap-2 mb-5">
              <div>
                <h2 id="ratings-heading" className="text-lg font-bold text-[#F1F5F9]">
                  Review Score Distribution
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Scores 10–100 across {analytics.ratedCount} rated entries (0 / unrated excluded)
                </p>
              </div>
              <span className="font-mono text-sm font-semibold text-[#F5A623] tabular-nums">
                Avg {analytics.averageRating ?? '—'}
              </span>
            </div>

            {/* Vertical Bar Histogram */}
            <div className="h-44 flex items-end gap-2 pt-5 pb-1 px-2 bg-[#11141B] border border-[#2D364A]">
              {analytics.ratingHistogram.map((bucket) => {
                const heightPct =
                  bucket.count === 0
                    ? 0
                    : Math.max(6, Math.round((bucket.count / maxRatingBucket) * 100));
                const barColor =
                  bucket.score >= 80
                    ? '#22C55E'
                    : bucket.score >= 50
                      ? '#F5A623'
                      : '#F43F5E';

                return (
                  <div
                    key={bucket.score}
                    className="flex-1 h-full flex flex-col items-center justify-end gap-1"
                  >
                    <span className="font-mono text-[10px] text-[#94A3B8] tabular-nums">
                      {bucket.count > 0 ? bucket.count : ''}
                    </span>
                    <div className="w-full flex-1 flex items-end">
                      <div
                        className="w-full transition-opacity hover:opacity-85"
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor: barColor,
                        }}
                        title={`Score ${bucket.score}: ${bucket.count} games`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-2 px-2 mt-1.5">
              {analytics.ratingHistogram.map((bucket) => (
                <div
                  key={bucket.score}
                  className="flex-1 text-center font-mono text-[11px] text-[#94A3B8] tabular-nums"
                >
                  {bucket.label}
                </div>
              ))}
            </div>
          </div>

          {/* Hall of Fame (Top Rated 90-100) */}
          <div className="mt-6 pt-5 border-t border-[#2D364A]">
            <div className="flex items-baseline justify-between mb-3">
              <h3 className="text-sm font-bold text-[#F1F5F9]">
                Top Rated Favorites (90–100)
              </h3>
              <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                {analytics.topRatedGames.length} total
              </span>
            </div>

            <div className="divide-y divide-[#2D364A]/70">
              {analytics.topRatedGames.slice(0, 6).map((game) => (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => onSelectGame(game)}
                  className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-[#232A3A]/60 px-2 -mx-2 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#F1F5F9] truncate">
                      {game.title}
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      {game.platform}
                      {game.effectivePlaytimeSeconds > 0 && (
                        <>
                          <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                          <span className="font-mono tabular-nums">
                            {formatDuration(game.effectivePlaytimeSeconds, true)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums shrink-0">
                    {game.reviewScore}/100
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Currently Playing Strip */}
      <section aria-labelledby="playing-heading" className="console-panel p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-3 mb-4">
          <h2 id="playing-heading" className="text-lg font-bold text-[#F1F5F9]">
            Currently Active Slots
          </h2>
          <span className="font-mono text-xs text-sky-400 tabular-nums">
            {analytics.currentlyPlaying.length} active
          </span>
        </div>

        {analytics.currentlyPlaying.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">
            No games are currently marked as Playing in this CSV export.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {analytics.currentlyPlaying.map((game) => (
              <button
                key={game.id}
                type="button"
                onClick={() => onSelectGame(game)}
                className="text-left p-4 bg-[#141822] border border-[#2D364A] hover:border-sky-400/60 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F5A623]"
              >
                <div className="font-medium text-sm text-[#F1F5F9] truncate">
                  {game.title}
                </div>
                <div className="mt-1.5 text-xs text-[#94A3B8]">
                  <span>{game.platform}</span>
                  <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                  <span className="font-mono text-sky-400 tabular-nums">
                    {formatDuration(game.effectivePlaytimeSeconds)}
                  </span>
                  {game.flags.completed && (
                    <>
                      <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                      <span className="text-emerald-400">Also Completed</span>
                    </>
                  )}
                </div>
                {game.startDate.raw && (
                  <div className="mt-2 font-mono text-[11px] text-[#64748B] tabular-nums">
                    Started {game.startDate.raw}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Length vs. Rating Sweet Spot + Short Gems / Long Slogs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section
          aria-labelledby="sweetspot-heading"
          className="console-panel p-5 sm:p-6 lg:col-span-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
              <div>
                <h2 id="sweetspot-heading" className="text-lg font-bold text-[#F1F5F9]">
                  Length vs. Rating Sweet Spot
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Average review score grouped by total logged playtime
                </p>
              </div>
              {bestLengthBucket && (
                <span className="font-mono text-xs text-emerald-400 tabular-nums">
                  Peak: {bestLengthBucket.label} ({bestLengthBucket.averageRating})
                </span>
              )}
            </div>

            <div className="space-y-3.5">
              {analytics.lengthVsRatingBuckets.map((bucket) => {
                const score = bucket.averageRating ?? 0;
                const isBest = bestLengthBucket?.id === bucket.id;
                const barColor =
                  bucket.averageRating === null
                    ? 'bg-[#2D364A]'
                    : isBest
                      ? 'bg-emerald-400'
                      : score >= 60
                        ? 'bg-[#F5A623]/85'
                        : 'bg-rose-400/80';

                return (
                  <div key={bucket.id}>
                    <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
                      <span className="font-mono font-medium text-[#F1F5F9]">
                        {bucket.label}
                      </span>
                      <span className="font-mono text-[#94A3B8] tabular-nums">
                        {bucket.averageRating !== null ? (
                          <>
                            <strong className={isBest ? 'text-emerald-400' : 'text-[#F1F5F9]'}>
                              {bucket.averageRating}
                            </strong>
                            /100
                            <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                            {bucket.ratedCount} rated ({bucket.count} total)
                          </>
                        ) : (
                          <span>No rated entries ({bucket.count} total)</span>
                        )}
                      </span>
                    </div>
                    <div className="h-3 bg-[#11141B] border border-[#2D364A]">
                      <div
                        className={`h-full ${barColor}`}
                        style={{ width: `${Math.min(100, Math.round(score))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#2D364A] text-xs text-[#64748B]">
            Only timed games with non-zero review scores contribute to bucket averages.
          </div>
        </section>

        <section
          aria-labelledby="spotlight-heading"
          className="console-panel p-5 sm:p-6 lg:col-span-6 flex flex-col"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 id="spotlight-heading" className="text-lg font-bold text-[#F1F5F9]">
                {spotlightTab === 'gems' ? 'Short Gems (<= 12h, 80+)' : 'Long Slogs (10h+, <= 50)'}
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                {spotlightTab === 'gems'
                  ? 'High-impact games that delivered big scores in compact runtimes'
                  : 'High-hour investments that ended with lower review scores'}
              </p>
            </div>

            <div className="inline-flex bg-[#11141B] border border-[#2D364A] p-0.5">
              <button
                type="button"
                onClick={() => setSpotlightTab('gems')}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  spotlightTab === 'gems'
                    ? 'bg-[#232A3A] text-emerald-400'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                Short Gems ({analytics.shortGems.length})
              </button>
              <button
                type="button"
                onClick={() => setSpotlightTab('slogs')}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  spotlightTab === 'slogs'
                    ? 'bg-[#232A3A] text-rose-400'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                Long Slogs ({analytics.longSlogs.length})
              </button>
            </div>
          </div>

          {(() => {
            const list = spotlightTab === 'gems' ? analytics.shortGems : analytics.longSlogs;
            if (list.length === 0) {
              return (
                <p className="text-xs text-[#94A3B8] py-6">
                  No rated entries match this spotlight criteria in the current CSV.
                </p>
              );
            }
            return (
              <div className="divide-y divide-[#2D364A]/70 flex-1">
                {list.slice(0, 6).map((game) => (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => onSelectGame(game)}
                    className="w-full py-2.5 px-2 -mx-2 flex items-center justify-between gap-3 text-left hover:bg-[#232A3A]/60 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#F1F5F9] truncate">
                        {game.title}
                      </div>
                      <div className="text-[11px] text-[#94A3B8] font-mono tabular-nums">
                        {game.platform} · {formatDuration(game.effectivePlaytimeSeconds)}
                      </div>
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                        spotlightTab === 'gems' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {game.reviewScore}/100
                    </span>
                  </button>
                ))}
              </div>
            );
          })()}
        </section>
      </div>

      {/* Playtime Concentration + All-Time Marathon Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section
          aria-labelledby="concentration-heading"
          className="console-panel p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between"
        >
          <div>
            <h2 id="concentration-heading" className="text-lg font-bold text-[#F1F5F9]">
              Playtime Concentration
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5 mb-5">
              Share of total hours concentrated in your most-played titles
            </p>

            <div className="space-y-4">
              {[
                {
                  label: 'Top 10 Games',
                  pct: analytics.playtimeConcentration.top10SharePercent,
                  sub: `${analytics.playtimeConcentration.top10Hours.toLocaleString()}h`,
                },
                {
                  label: 'Top 25 Games',
                  pct: analytics.playtimeConcentration.top25SharePercent,
                  sub: null,
                },
                {
                  label: 'Top 50 Games',
                  pct: analytics.playtimeConcentration.top50SharePercent,
                  sub: null,
                },
              ].map((tier) => (
                <div key={tier.label}>
                  <div className="flex items-baseline justify-between text-xs mb-1">
                    <span className="text-[#F1F5F9] font-medium">{tier.label}</span>
                    <span className="font-mono text-[#F5A623] tabular-nums">
                      <strong>{tier.pct}%</strong> of all hours
                      {tier.sub && <span className="text-[#94A3B8]"> ({tier.sub})</span>}
                    </span>
                  </div>
                  <div className="h-3 bg-[#11141B] border border-[#2D364A]">
                    <div
                      className="h-full bg-[#F5A623]/85"
                      style={{ width: `${Math.min(100, Math.round(tier.pct))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#2D364A] grid grid-cols-2 gap-4 text-xs">
            <div>
              <div className="text-[#94A3B8]">Median Playtime</div>
              <div className="mt-1 font-mono text-base font-semibold text-[#F1F5F9] tabular-nums">
                {formatDuration(analytics.playtimeConcentration.medianSeconds)}
              </div>
            </div>
            <div>
              <div className="text-[#94A3B8]">Mean Playtime</div>
              <div className="mt-1 font-mono text-base font-semibold text-[#F1F5F9] tabular-nums">
                {formatDuration(analytics.playtimeConcentration.averageSeconds)}
              </div>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="marathon-heading"
          className="console-panel p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 id="marathon-heading" className="text-lg font-bold text-[#F1F5F9]">
                All-Time Marathon Leaderboard
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Highest logged playtime across {analytics.playtimeConcentration.timedGameCount} timed entries
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#2D364A]/70">
            {analytics.playtimeConcentration.marathonGames.map((game, idx) => (
              <button
                key={game.id}
                type="button"
                onClick={() => onSelectGame(game)}
                className="w-full py-2 px-2 -mx-2 flex items-center justify-between gap-3 text-left hover:bg-[#232A3A]/60 transition-colors cursor-pointer"
              >
                <div className="flex items-baseline gap-3 min-w-0">
                  <span className="font-mono text-xs text-[#64748B] w-5 tabular-nums shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#F1F5F9] truncate">
                      {game.title}
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      <span className={STATUS_COLORS[game.primaryStatus].text}>
                        {game.primaryStatus}
                      </span>
                      <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                      <span>{game.platform}</span>
                      {game.reviewScore !== null && (
                        <>
                          <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                          <span className="font-mono tabular-nums">{game.reviewScore}/100</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold text-[#F5A623] tabular-nums shrink-0">
                  {formatDuration(game.effectivePlaytimeSeconds)}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Replays & Multi-Entry Titles + Storefront Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section aria-labelledby="replays-heading" className="console-panel p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 id="replays-heading" className="text-lg font-bold text-[#F1F5F9]">
                Replays &amp; Multi-Entry Titles
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Games logged multiple times across replays or platforms
              </p>
            </div>
            <span className="font-mono text-xs text-[#F5A623] tabular-nums">
              {analytics.multiEntryTitles.length} titles
            </span>
          </div>

          {analytics.multiEntryTitles.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">
              No repeated titles or Replay-flagged entries found in this export.
            </p>
          ) : (
            <div className="divide-y divide-[#2D364A]/70 max-h-72 overflow-y-auto pr-1 pb-1">
              {analytics.multiEntryTitles.slice(0, 12).map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => onDrilldownLibrary({ search: item.title })}
                  className="w-full py-2.5 px-2 flex items-center justify-between gap-3 text-left hover:bg-[#232A3A]/60 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#F1F5F9] truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[#94A3B8] font-mono tabular-nums">
                      {item.entryCount} {item.entryCount === 1 ? 'entry (Replay)' : 'entries'} ·{' '}
                      {item.platforms.join(', ')}
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-sky-400 tabular-nums shrink-0">
                    {item.totalSeconds > 0 ? formatDuration(item.totalSeconds, true) : '—'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="storefront-heading" className="console-panel p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 id="storefront-heading" className="text-lg font-bold text-[#F1F5F9]">
                Storefront Breakdown
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Library distribution across populated HLTB Storefront tags
              </p>
            </div>
            <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
              {analytics.storefrontBreakdown.length} storefronts
            </span>
          </div>

          {analytics.storefrontBreakdown.length === 0 ? (
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              No storefront values were recorded in this CSV export. Tag games with storefronts on
              HowLongToBeat (e.g. Steam, GOG, eShop) to see your storefront breakdown here.
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.storefrontBreakdown.slice(0, 8).map((store) => {
                const pct = Math.max(
                  3,
                  Math.round((store.totalGames / maxStorefrontCount) * 100)
                );
                return (
                  <div key={store.storefront}>
                    <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
                      <span className="font-medium text-[#F1F5F9] truncate">
                        {store.storefront}
                      </span>
                      <span className="font-mono text-[#94A3B8] tabular-nums whitespace-nowrap shrink-0">
                        <strong className="text-[#F1F5F9]">{store.totalGames}</strong> games
                        <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                        {formatHoursDecimal(store.totalSeconds)}
                        {store.finishRatePercent !== null && (
                          <>
                            <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                            {store.finishRatePercent}% finish
                          </>
                        )}
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#11141B] border border-[#2D364A]">
                      <div
                        className="h-full bg-indigo-400/85"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
