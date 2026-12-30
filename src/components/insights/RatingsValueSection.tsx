import { useState } from 'react';
import { DeepAnalytics, GameEntry, LibraryAnalytics } from '../../types/hltb';
import { formatDuration, formatHoursDecimal } from '../../utils/csvParser';
import { ScatterPlotChart } from './ScatterPlotChart';

interface RatingsValueSectionProps {
  analytics: LibraryAnalytics;
  deep: DeepAnalytics;
  onSelectGame: (game: GameEntry) => void;
}

export function RatingsValueSection({
  analytics,
  deep,
  onSelectGame,
}: RatingsValueSectionProps) {
  const [spotlightTab, setSpotlightTab] = useState<'gems' | 'slogs'>('gems');

  const bestLengthBucket = [...analytics.lengthVsRatingBuckets]
    .filter((b) => b.averageRating !== null && b.ratedCount > 0)
    .sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0))[0];

  const maxComparisonCount = Math.max(
    1,
    ...deep.completedVsRetiredScores.buckets.flatMap((b) => [
      b.completedCount,
      b.retiredCount,
    ])
  );

  return (
    <div className="space-y-6">
      {/* 1. Playtime vs Review Score Scatter Plot */}
      <ScatterPlotChart
        points={deep.scatterPoints}
        onSelectGame={onSelectGame}
      />

      {/* 2. Quality of Time Invested */}
      <section aria-labelledby="quality-time-heading" className="console-panel p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <div>
            <h2 id="quality-time-heading" className="text-lg font-bold text-[#F1F5F9]">
              Quality of Time Invested
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              How your total logged playtime hours break down across review score tiers
            </p>
          </div>
          <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
            {formatHoursDecimal(analytics.totalPlaytimeSeconds)} total logged
          </span>
        </div>

        {/* Stacked Proportional Bar */}
        <div
          className="h-4 w-full flex overflow-hidden bg-[#11141B] border border-[#2D364A]"
          role="img"
          aria-label="Playtime share by review score tier"
        >
          {deep.qualityTimeTiers.map((tier) => {
            if (tier.totalSeconds <= 0) return null;
            return (
              <div
                key={tier.id}
                style={{
                  width: `${tier.sharePercent}%`,
                  backgroundColor: tier.colorHex,
                }}
                title={`${tier.label} (${tier.rangeLabel}): ${formatHoursDecimal(tier.totalSeconds)} (${tier.sharePercent}%)`}
                className="h-full border-r border-[#11141B] last:border-r-0"
              />
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {deep.qualityTimeTiers.map((tier) => (
            <div
              key={tier.id}
              className="p-3.5 bg-[#141822] border border-[#2D364A] flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="inline-block w-2 h-2 shrink-0"
                    style={{ backgroundColor: tier.colorHex }}
                  />
                  {tier.label}
                </span>
                <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                  {tier.rangeLabel}
                </span>
              </div>
              <div className="mt-2 font-mono text-xl font-semibold text-[#F1F5F9] tabular-nums">
                {tier.sharePercent}%
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#94A3B8] tabular-nums">
                {formatHoursDecimal(tier.totalSeconds)} · {tier.gameCount} games
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Length vs. Rating Sweet Spot + Short Gems / Long Slogs (moved from Overview) */}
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
                {spotlightTab === 'gems'
                  ? 'Elite Short Gems (≤ 12h, 80+)'
                  : 'Steepest Long Slogs (10h+, ≤ 50)'}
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

      {/* 4. Completed vs. Retired Score Comparison + Playstyle Rating Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section
          aria-labelledby="comp-ret-scores-heading"
          className="console-panel p-5 sm:p-6 lg:col-span-7 flex flex-col justify-between"
        >
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
              <div>
                <h2 id="comp-ret-scores-heading" className="text-lg font-bold text-[#F1F5F9]">
                  Completed vs. Retired Score Distribution
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Comparing review scores of finished games against retired drop-offs
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
                <span className="text-emerald-400">
                  Completed Avg: {deep.completedVsRetiredScores.completedAvg ?? '—'}
                </span>
                <span className="text-rose-400">
                  Retired Avg: {deep.completedVsRetiredScores.retiredAvg ?? '—'}
                </span>
              </div>
            </div>

            <div className="h-44 flex items-end gap-2 pt-5 pb-1 px-2 bg-[#11141B] border border-[#2D364A]">
              {deep.completedVsRetiredScores.buckets.map((bucket) => {
                const compPct =
                  bucket.completedCount === 0
                    ? 0
                    : Math.max(5, Math.round((bucket.completedCount / maxComparisonCount) * 100));
                const retPct =
                  bucket.retiredCount === 0
                    ? 0
                    : Math.max(5, Math.round((bucket.retiredCount / maxComparisonCount) * 100));

                return (
                  <div
                    key={bucket.score}
                    className="flex-1 h-full flex flex-col justify-end"
                    title={`Score ${bucket.score}: ${bucket.completedCount} completed, ${bucket.retiredCount} retired`}
                  >
                    <div className="flex-1 flex items-end gap-0.5">
                      <div className="flex-1 h-full flex items-end">
                        <div
                          className="w-full bg-emerald-500/85"
                          style={{ height: `${compPct}%` }}
                        />
                      </div>
                      <div className="flex-1 h-full flex items-end">
                        <div
                          className="w-full bg-rose-500/85"
                          style={{ height: `${retPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-2 px-2 mt-1.5">
              {deep.completedVsRetiredScores.buckets.map((bucket) => (
                <div
                  key={bucket.score}
                  className="flex-1 text-center font-mono text-[11px] text-[#94A3B8] tabular-nums"
                >
                  {bucket.label}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#2D364A] flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#94A3B8] tabular-nums">
            <span className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-emerald-500/85 inline-block" />
                Completed ({deep.completedVsRetiredScores.completedRatedCount} rated)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-rose-500/85 inline-block" />
                Retired ({deep.completedVsRetiredScores.retiredRatedCount} rated)
              </span>
            </span>
          </div>
        </section>

        <section
          aria-labelledby="playstyle-rating-heading"
          className="console-panel p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between"
        >
          <div>
            <h2 id="playstyle-rating-heading" className="text-lg font-bold text-[#F1F5F9]">
              Playstyle Rating Matrix
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5 mb-5">
              Do you rate games higher when going Completionist vs. Main Story?
            </p>

            <div className="space-y-4">
              {deep.playstyleRatings.map((item) => {
                const score = item.averageRating ?? 0;
                return (
                  <div key={item.label}>
                    <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
                      <span className="font-medium text-[#F1F5F9]">{item.label}</span>
                      <span className="font-mono text-[#94A3B8] tabular-nums">
                        {item.averageRating !== null ? (
                          <>
                            <strong className="text-[#F5A623]">{item.averageRating}</strong>/100
                            <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                            {item.ratedCount} rated
                          </>
                        ) : (
                          <span>Unrated ({item.count})</span>
                        )}
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#11141B] border border-[#2D364A]">
                      <div
                        className="h-full bg-[#F5A623]/85"
                        style={{ width: `${Math.min(100, Math.round(score))}%` }}
                      />
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-[#64748B] tabular-nums">
                      {item.count} finished · {formatHoursDecimal(item.totalSeconds)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
