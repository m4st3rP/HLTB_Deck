import { useMemo, useState } from 'react';
import { DeepAnalytics, GameEntry, LibraryAnalytics } from '../../types/hltb';
import { formatHoursDecimal } from '../../utils/csvParser';
import { STATUS_COLORS } from '../../utils/statusTheme';

interface CohortsHabitsSectionProps {
  analytics: LibraryAnalytics;
  deep: DeepAnalytics;
  onSelectGame: (game: GameEntry) => void;
}

export function CohortsHabitsSection({
  analytics,
  deep,
  onSelectGame,
}: CohortsHabitsSectionProps) {
  const [eraScope, setEraScope] = useState<'modern' | 'all'>('modern');

  const visibleEraYears = useMemo(() => {
    if (eraScope === 'all') return analytics.platformEraTimeline;
    const modern = analytics.platformEraTimeline.filter((y) => y.year >= 2020);
    return modern.length > 0 ? modern : analytics.platformEraTimeline;
  }, [analytics.platformEraTimeline, eraScope]);

  const maxStorefrontCount = Math.max(
    1,
    ...analytics.storefrontBreakdown.map((s) => s.totalGames)
  );

  const { multitasking } = deep;

  return (
    <div className="space-y-6">
      {/* 1. Added-Year Cohort Survival Chart */}
      <section aria-labelledby="cohort-heading" className="console-panel p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="cohort-heading" className="text-lg font-bold text-[#F1F5F9]">
              Added-Year Cohort Survival Chart
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Outcome share of every game added to HLTB during each calendar year
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-[#94A3B8]">
            {(
              [
                ['Completed', STATUS_COLORS.Completed.hex],
                ['Playing', STATUS_COLORS.Playing.hex],
                ['Paused', STATUS_COLORS.Paused.hex],
                ['Backlog', STATUS_COLORS.Backlog.hex],
                ['Retired', STATUS_COLORS.Retired.hex],
              ] as const
            ).map(([label, hex]) => (
              <span key={label} className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-block w-2.5 h-2.5"
                  style={{ backgroundColor: hex }}
                />
                {label}
              </span>
            ))}
          </div>
        </div>

        {deep.addedYearCohorts.length === 0 ? (
          <p className="text-xs text-[#94A3B8]">
            No valid Added timestamps were found in this CSV export.
          </p>
        ) : (
          <div className="space-y-3">
            {deep.addedYearCohorts.slice(0, 12).map((cohort) => {
              const segments = [
                { label: 'Completed', pct: cohort.completedPct, count: cohort.completed, hex: STATUS_COLORS.Completed.hex },
                { label: 'Playing', pct: cohort.playingPct, count: cohort.playing, hex: STATUS_COLORS.Playing.hex },
                { label: 'Paused', pct: cohort.pausedPct, count: cohort.paused, hex: STATUS_COLORS.Paused.hex },
                { label: 'Backlog', pct: cohort.backlogPct, count: cohort.backlog, hex: STATUS_COLORS.Backlog.hex },
                { label: 'Retired', pct: cohort.retiredPct, count: cohort.retired, hex: STATUS_COLORS.Retired.hex },
                { label: 'Unsure', pct: cohort.unsurePct, count: cohort.unsure, hex: STATUS_COLORS.Unsure.hex },
              ];
              return (
                <div key={cohort.year} className="grid grid-cols-12 items-center gap-3 text-xs">
                  <div className="col-span-3 sm:col-span-2 font-mono tabular-nums">
                    <span className="font-semibold text-[#F1F5F9]">{cohort.year}</span>
                    <span className="text-[#64748B] ml-1.5">({cohort.totalAdded})</span>
                  </div>
                  <div className="col-span-9 sm:col-span-6">
                    <div className="h-3.5 w-full flex overflow-hidden bg-[#11141B] border border-[#2D364A]">
                      {segments.map((seg) =>
                        seg.count > 0 ? (
                          <div
                            key={seg.label}
                            style={{ width: `${seg.pct}%`, backgroundColor: seg.hex }}
                            title={`${cohort.year} ${seg.label}: ${seg.count} (${seg.pct}%)`}
                            className="h-full border-r border-[#11141B] last:border-r-0"
                          />
                        ) : null
                      )}
                    </div>
                  </div>
                  <div className="col-span-12 sm:col-span-4 font-mono text-[11px] text-[#94A3B8] tabular-nums">
                    <span className="text-emerald-400">{cohort.completedPct}% beat</span>
                    <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                    <span className="text-indigo-300">{cohort.backlogPct}% backlog</span>
                    <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                    <span className="text-rose-400">{cohort.retiredPct}% ret</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Backlog Burn Rate + 3. Shelf-to-Start Wait Insights (moved from BacklogView) */}
      {analytics.burnRateTimeline.length > 0 && (
        <section aria-labelledby="burnrate-heading" className="console-panel p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <div>
              <h2 id="burnrate-heading" className="text-lg font-bold text-[#F1F5F9]">
                Backlog Burn Rate (Added vs. Cleared)
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Yearly games added vs. cleared (completed + retired by Last Updated year)
              </p>
            </div>
            <span className="font-mono text-xs text-[#94A3B8]">
              Negative delta = shrinking backlog
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#2D364A] text-xs text-[#94A3B8]">
                  <th className="py-2 pr-4 font-medium">Year</th>
                  <th className="py-2 px-3 font-medium text-right">Added</th>
                  <th className="py-2 px-3 font-medium text-right">Cleared</th>
                  <th className="py-2 px-3 font-medium text-right">Completed</th>
                  <th className="py-2 px-3 font-medium text-right">Retired</th>
                  <th className="py-2 pl-3 font-medium text-right">Net Delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2D364A]/60 text-xs font-mono tabular-nums">
                {[...analytics.burnRateTimeline].reverse().slice(0, 10).map((row) => {
                  const deltaClass =
                    row.netBacklogDelta < 0
                      ? 'text-emerald-400'
                      : row.netBacklogDelta > 0
                        ? 'text-rose-400'
                        : 'text-[#94A3B8]';
                  const deltaPrefix = row.netBacklogDelta > 0 ? '+' : '';
                  return (
                    <tr key={row.year} className="hover:bg-[#232A3A]/50">
                      <td className="py-2.5 pr-4 font-semibold text-[#F1F5F9]">{row.year}</td>
                      <td className="py-2.5 px-3 text-right text-indigo-300">{row.addedCount}</td>
                      <td className="py-2.5 px-3 text-right text-[#F1F5F9]">{row.clearedCount}</td>
                      <td className="py-2.5 px-3 text-right text-emerald-400">
                        {row.clearedCompletedCount}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#94A3B8]">{row.retiredCount}</td>
                      <td className={`py-2.5 pl-3 text-right font-semibold ${deltaClass}`}>
                        {deltaPrefix}
                        {row.netBacklogDelta}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section aria-labelledby="shelf-heading" className="console-panel p-5 sm:p-6">
        <div className="mb-5">
          <h2 id="shelf-heading" className="text-lg font-bold text-[#F1F5F9]">
            Shelf-to-Start Wait Insights
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Finish rates and review scores by how long games sat between Added and Start Date
          </p>
        </div>

        {analytics.shelfToStartBuckets.every((b) => b.count === 0) ? (
          <p className="text-xs text-[#94A3B8]">
            No entries with both Added timestamps and full Start Dates were found in this CSV.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {analytics.shelfToStartBuckets.map((bucket) => (
              <div
                key={bucket.id}
                className="p-3.5 bg-[#141822] border border-[#2D364A] flex flex-col justify-between gap-2"
              >
                <div className="text-xs text-[#94A3B8]">{bucket.label}</div>
                <div className="font-mono text-xl font-semibold text-[#F1F5F9] tabular-nums">
                  {bucket.count}
                </div>
                <div className="pt-2 border-t border-[#2D364A]/80 space-y-1 font-mono text-[11px] tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Finish</span>
                    <span className="text-emerald-400">
                      {bucket.finishRatePercent !== null ? `${bucket.finishRatePercent}%` : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Avg Score</span>
                    <span className="text-[#F5A623]">
                      {bucket.averageRating !== null ? bucket.averageRating : '—'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Multitasking / Concurrency Analysis */}
      <section aria-labelledby="multitask-heading" className="console-panel p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="multitask-heading" className="text-lg font-bold text-[#F1F5F9]">
              Multitasking &amp; Concurrency Analysis
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Measures overlapping Start-to-Finish date spans across {multitasking.analyzedRunsCount} dated runs
            </p>
          </div>
          {multitasking.medianConcurrent !== null && (
            <div className="font-mono text-xs text-[#94A3B8] tabular-nums">
              Median concurrent:{' '}
              <strong className="text-[#F1F5F9]">{multitasking.medianConcurrent}</strong>
              <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
              Peak overlap:{' '}
              <strong className="text-[#F5A623]">
                {multitasking.peakConcurrent} games
              </strong>
              {multitasking.peakMonthLabel && ` (${multitasking.peakMonthLabel})`}
            </div>
          )}
        </div>

        {multitasking.analyzedRunsCount === 0 ? (
          <p className="text-xs text-[#94A3B8]">
            Log full Start Dates and Completion/Update Dates to measure how juggling multiple games
            affects your finish rate and enjoyment.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {multitasking.buckets.map((bucket) => (
                <div
                  key={bucket.id}
                  className="p-4 bg-[#141822] border border-[#2D364A] flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-semibold text-[#F1F5F9]">{bucket.label}</div>
                    <div className="mt-1.5 font-mono text-2xl font-semibold text-[#F5A623] tabular-nums">
                      {bucket.gameCount}
                    </div>
                    <div className="text-[11px] text-[#64748B]">runs analyzed</div>
                  </div>
                  <div className="pt-2.5 border-t border-[#2D364A] space-y-1 font-mono text-xs tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-[#94A3B8]">Finish Rate</span>
                      <span className="text-emerald-400">
                        {bucket.finishRatePercent !== null ? `${bucket.finishRatePercent}%` : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#94A3B8]">Avg Score</span>
                      <span className="text-[#F1F5F9]">
                        {bucket.averageRating !== null ? bucket.averageRating : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-5 p-4 bg-[#141822] border border-[#2D364A]">
              <div className="text-xs font-bold text-[#F5A623] uppercase tracking-wider mb-2.5">
                Busiest Overlap Month ({multitasking.peakMonthLabel ?? '—'})
              </div>
              {multitasking.peakMonthGames.length === 0 ? (
                <p className="text-xs text-[#64748B]">No overlapping month detected.</p>
              ) : (
                <>
                  <div className="divide-y divide-[#2D364A]/70 max-h-44 overflow-y-auto pr-1">
                    {multitasking.peakMonthGames.slice(0, 8).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => onSelectGame(g)}
                        className="w-full py-1.5 flex items-center justify-between gap-2 text-left text-xs hover:text-[#F5A623] cursor-pointer"
                      >
                        <span className="truncate text-[#F1F5F9]">{g.title}</span>
                        <span className="font-mono text-[11px] text-[#94A3B8] shrink-0">
                          {g.platform}
                        </span>
                      </button>
                    ))}
                  </div>
                  {multitasking.peakMonthTotalGames >
                    Math.min(8, multitasking.peakMonthGames.length) && (
                    <p className="mt-2 pt-2 border-t border-[#2D364A]/70 text-[11px] font-mono text-[#64748B] tabular-nums">
                      +
                      {multitasking.peakMonthTotalGames -
                        Math.min(8, multitasking.peakMonthGames.length)}{' '}
                      more overlapping titles in {multitasking.peakMonthLabel}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 5. Platform Era Shift (moved from Timelines) + Storefront Breakdown (moved from Overview) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section
          aria-labelledby="era-heading"
          className="console-panel p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 id="era-heading" className="text-lg font-bold text-[#F1F5F9]">
                Platform Era Shift
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                How your primary platforms for completed games shifted across years
              </p>
            </div>
            <div className="inline-flex bg-[#11141B] border border-[#2D364A] p-0.5">
              <button
                type="button"
                onClick={() => setEraScope('modern')}
                className={`px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  eraScope === 'modern'
                    ? 'bg-[#232A3A] text-[#F5A623]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                2020+
              </button>
              <button
                type="button"
                onClick={() => setEraScope('all')}
                className={`px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  eraScope === 'all'
                    ? 'bg-[#232A3A] text-[#F5A623]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                All Years
              </button>
            </div>
          </div>

          {visibleEraYears.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">No dated platform completions found.</p>
          ) : (
            <div className="space-y-3">
              {[...visibleEraYears].reverse().map((row) => {
                const palette = ['#F5A623', '#38BDF8', '#22C55E', '#64748B'];
                return (
                  <div key={row.year} className="grid grid-cols-12 items-center gap-3 text-xs">
                    <div className="col-span-2 font-mono font-semibold text-[#F1F5F9] tabular-nums">
                      {row.year}
                    </div>
                    <div className="col-span-10 sm:col-span-5">
                      <div className="h-3.5 w-full flex overflow-hidden bg-[#11141B] border border-[#2D364A]">
                        {row.topPlatforms.map((seg, i) => (
                          <div
                            key={seg.platform}
                            style={{
                              width: `${seg.sharePercent}%`,
                              backgroundColor: palette[i % palette.length],
                            }}
                            title={`${seg.platform}: ${seg.count} (${seg.sharePercent}%)`}
                            className="h-full border-r border-[#11141B] last:border-r-0"
                          />
                        ))}
                      </div>
                    </div>
                    <div className="col-span-12 sm:col-span-5 font-mono text-[11px] text-[#94A3B8] truncate tabular-nums">
                      {row.topPlatforms
                        .map((seg) => `${seg.platform} ${seg.sharePercent}%`)
                        .join(' · ')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section
          aria-labelledby="storefront-heading"
          className="console-panel p-5 sm:p-6 lg:col-span-5"
        >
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
