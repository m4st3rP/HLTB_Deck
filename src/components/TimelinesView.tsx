import { useMemo, useState } from 'react';
import {
  DeepAnalytics,
  GameEntry,
  LibraryAnalytics,
  LibraryDrilldownFilter,
} from '../types/hltb';
import { computeMonthlyBreakdown } from '../utils/analytics';
import { formatDuration, formatHoursDecimal } from '../utils/csvParser';
import { CompletionHeatmap } from './insights/CompletionHeatmap';

interface TimelinesViewProps {
  games: GameEntry[];
  analytics: LibraryAnalytics;
  deep: DeepAnalytics;
  onSelectGame: (game: GameEntry) => void;
  onDrilldownLibrary: (filter: LibraryDrilldownFilter) => void;
}

export function TimelinesView({
  games,
  analytics,
  deep,
  onSelectGame,
  onDrilldownLibrary,
}: TimelinesViewProps) {
  const [eraMode, setEraMode] = useState<'modern' | 'all'>('modern');
  const [metricMode, setMetricMode] = useState<'count' | 'hours' | 'rating'>('count');
  const currentYear = new Date().getFullYear();
  const hasDatedYears = analytics.availableCompletionYears.length > 0;
  const [selectedYear, setSelectedYear] = useState<number>(() => {
    const latest = analytics.availableCompletionYears[0];
    return latest ?? currentYear;
  });

  const visibleYears = useMemo(() => {
    if (eraMode === 'all') return analytics.yearlyTimeline;
    const modern = analytics.yearlyTimeline.filter((y) => y.year >= 2020);
    return modern.length > 0 ? modern : analytics.yearlyTimeline;
  }, [analytics.yearlyTimeline, eraMode]);

  const maxYearlyValue =
    metricMode === 'rating'
      ? 100
      : Math.max(
          1,
          ...visibleYears.map((y) =>
            metricMode === 'count' ? y.completedCount : y.completedSeconds
          )
        );

  const activeYear = analytics.availableCompletionYears.includes(selectedYear)
    ? selectedYear
    : (analytics.availableCompletionYears[0] ?? currentYear);

  const monthlyData = useMemo(
    () => computeMonthlyBreakdown(games, activeYear),
    [games, activeYear]
  );

  const maxMonthCount = Math.max(
    1,
    ...monthlyData.months.map((m) => m.completedCount)
  );

  const selectedYearGames = useMemo(
    () =>
      games
        .filter((g) => g.flags.completed && g.completionDate.year === activeYear)
        .sort((a, b) => b.completionDate.sortKey - a.completionDate.sortKey),
    [games, activeYear]
  );

  const maxLengthBucket = Math.max(
    1,
    ...analytics.completionLengthBuckets.map((b) => b.count)
  );

  const maxPlaystyle = Math.max(
    1,
    ...analytics.playstyleBreakdown.map((b) => b.count)
  );

  const peakYear = useMemo(() => {
    if (analytics.yearlyTimeline.length === 0) return null;
    return [...analytics.yearlyTimeline].sort(
      (a, b) => b.completedCount - a.completedCount
    )[0];
  }, [analytics.yearlyTimeline]);

  const yearTotalSeconds = selectedYearGames.reduce(
    (s, g) => s + g.effectivePlaytimeSeconds,
    0
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#2D364A] pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F1F5F9]">
            Completions &amp; Playtime Timelines
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B8]">
            Dated completions across{' '}
            <span className="font-mono text-[#F1F5F9] tabular-nums">
              {analytics.yearlyTimeline.length}
            </span>{' '}
            years
            {peakYear && (
              <>
                <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
                Peak year:{' '}
                <span className="font-mono text-[#F5A623] tabular-nums">
                  {peakYear.year} ({peakYear.completedCount} games)
                </span>
              </>
            )}
            <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
            <span className="font-mono tabular-nums">
              {analytics.undatedCompletedCount} undated completions
            </span>
          </p>
        </div>

        {/* Era + Metric Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex bg-[#141822] border border-[#2D364A] p-0.5">
            <button
              type="button"
              onClick={() => setEraMode('modern')}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                eraMode === 'modern'
                  ? 'bg-[#232A3A] text-[#F5A623]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              2020+ Era
            </button>
            <button
              type="button"
              onClick={() => setEraMode('all')}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                eraMode === 'all'
                  ? 'bg-[#232A3A] text-[#F5A623]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              All Years
            </button>
          </div>

          <div className="inline-flex bg-[#141822] border border-[#2D364A] p-0.5">
            <button
              type="button"
              onClick={() => setMetricMode('count')}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                metricMode === 'count'
                  ? 'bg-[#232A3A] text-[#F5A623]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              Games
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('hours')}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                metricMode === 'hours'
                  ? 'bg-[#232A3A] text-[#F5A623]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              Hours
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('rating')}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                metricMode === 'rating'
                  ? 'bg-[#232A3A] text-[#F5A623]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              Avg Score
            </button>
          </div>
        </div>
      </div>

      {/* Yearly & Monthly Dated Completions */}
      {!hasDatedYears ? (
        <section aria-labelledby="yearly-heading" className="console-panel p-6 sm:p-8 text-center">
          <h2 id="yearly-heading" className="text-lg font-bold text-[#F1F5F9]">
            No Dated Completions Yet
          </h2>
          <p className="mt-2 text-xs text-[#94A3B8] max-w-lg mx-auto leading-relaxed">
            None of the completed entries in this CSV have a Completion Date recorded. Add
            completion dates on HowLongToBeat to unlock yearly trends, monthly rhythms, and the
            365-day heatmap.
          </p>
        </section>
      ) : (
        <>
          {/* Yearly Bar Chart */}
          <section aria-labelledby="yearly-heading" className="console-panel p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
              <h2 id="yearly-heading" className="text-lg font-bold text-[#F1F5F9]">
            {metricMode === 'count'
              ? 'Games Completed per Year'
              : metricMode === 'hours'
                ? 'Completed Playtime Hours per Year'
                : 'Average Review Score by Completion Year'}
          </h2>
          <p className="text-xs text-[#94A3B8]">
            {metricMode === 'rating'
              ? 'Tracks how your average rating shifted across completion years'
              : 'Click any year bar to inspect its monthly rhythm below'}
          </p>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[520px]">
            <div className="h-56 flex items-end gap-2 sm:gap-3 pt-6 pb-2 px-3 bg-[#11141B] border border-[#2D364A]">
              {visibleYears.map((item) => {
                const value =
                  metricMode === 'count'
                    ? item.completedCount
                    : metricMode === 'hours'
                      ? item.completedSeconds
                      : (item.averageRating ?? 0);
                const heightPct =
                  value === 0 ? 0 : Math.max(5, Math.round((value / maxYearlyValue) * 100));
                const isSelected = item.year === activeYear;

                const barColorClass = isSelected
                  ? 'bg-[#F5A623]'
                  : metricMode === 'rating'
                    ? value >= 75
                      ? 'bg-emerald-500/80 group-hover:bg-emerald-400'
                      : value >= 55
                        ? 'bg-sky-400/80 group-hover:bg-sky-300'
                        : 'bg-rose-400/80 group-hover:bg-rose-300'
                    : 'bg-emerald-500/75 group-hover:bg-emerald-400';

                return (
                  <button
                    key={item.year}
                    type="button"
                    onClick={() => setSelectedYear(item.year)}
                    aria-label={`Inspect year ${item.year}: ${item.completedCount} completed, ${formatHoursDecimal(item.completedSeconds)}${item.averageRating !== null ? `, avg score ${item.averageRating}` : ''}`}
                    className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F5A623]"
                  >
                    <span
                      className={`font-mono text-[10px] sm:text-xs tabular-nums ${
                        isSelected ? 'text-[#F5A623] font-semibold' : 'text-[#94A3B8]'
                      }`}
                    >
                      {metricMode === 'count'
                        ? item.completedCount
                        : metricMode === 'hours'
                          ? formatHoursDecimal(item.completedSeconds)
                          : item.averageRating !== null
                            ? item.averageRating
                            : '—'}
                    </span>
                    <div className="w-full flex-1 flex items-end">
                      <div
                        className={`w-full transition-colors ${barColorClass}`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 sm:gap-3 px-3 mt-2">
              {visibleYears.map((item) => {
                const isSelected = item.year === activeYear;
                return (
                  <button
                    key={item.year}
                    type="button"
                    onClick={() => setSelectedYear(item.year)}
                    className={`flex-1 text-center font-mono text-[11px] tabular-nums cursor-pointer ${
                      isSelected ? 'text-[#F5A623] font-semibold' : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                    }`}
                  >
                    {eraMode === 'all' && visibleYears.length > 14
                      ? String(item.year).slice(2)
                      : item.year}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Selected Year Monthly Rhythm + Games Finished */}
      <section aria-labelledby="monthly-heading" className="console-panel p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 id="monthly-heading" className="text-lg font-bold text-[#F1F5F9]">
              {activeYear} Monthly Rhythm
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5 font-mono tabular-nums">
              {selectedYearGames.length} completed · {formatHoursDecimal(yearTotalSeconds)} logged
              {monthlyData.yearOnlyCount > 0 &&
                ` · ${monthlyData.yearOnlyCount} with year-only date`}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="timeline-year-select" className="text-xs text-[#94A3B8]">
              Year
            </label>
            <select
              id="timeline-year-select"
              value={activeYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-[#11141B] border border-[#2D364A] px-3 py-1.5 font-mono text-xs text-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-[#F5A623]"
            >
              {analytics.availableCompletionYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onDrilldownLibrary({ status: 'Completed', year: activeYear })}
              className="px-3 py-1.5 text-xs font-medium text-[#F5A623] bg-[#141822] border border-[#2D364A] hover:border-[#F5A623]/60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open in Library
            </button>
          </div>
        </div>

        {/* 12-Month Grid */}
        <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-2.5">
          {monthlyData.months.map((m) => {
            const intensity = m.completedCount / maxMonthCount;
            const bgStyle =
              m.completedCount === 0
                ? 'bg-[#141822] border-[#2D364A]'
                : intensity >= 0.7
                  ? 'bg-emerald-500/25 border-emerald-400/60'
                  : intensity >= 0.35
                    ? 'bg-emerald-500/15 border-emerald-500/40'
                    : 'bg-emerald-500/8 border-[#2D364A]';

            return (
              <div key={m.month} className={`p-3 border ${bgStyle}`}>
                <div className="text-xs text-[#94A3B8]">{m.label}</div>
                <div className="mt-1 font-mono text-lg font-semibold text-[#F1F5F9] tabular-nums">
                  {m.completedCount}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-[#94A3B8] tabular-nums">
                  {m.completedSeconds > 0 ? formatHoursDecimal(m.completedSeconds) : '—'}
                </div>
              </div>
            );
          })}
        </div>

        {/* Games Finished in Active Year */}
        {selectedYearGames.length > 0 && (
          <div className="mt-6 pt-5 border-t border-[#2D364A]">
            <div className="text-xs font-semibold text-[#94A3B8] mb-3">
              Completed in {activeYear} ({selectedYearGames.length})
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
              {selectedYearGames.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onSelectGame(g)}
                  className="text-left px-3 py-2 bg-[#141822] border border-[#2D364A] hover:border-[#3E4B66] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#F1F5F9] truncate">{g.title}</div>
                    <div className="text-[11px] text-[#94A3B8] font-mono tabular-nums">
                      {g.completionDate.raw || activeYear} · {g.platform}
                    </div>
                  </div>
                  <span className="font-mono text-xs text-emerald-400 tabular-nums shrink-0">
                    {formatDuration(g.effectivePlaytimeSeconds, true)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

          {/* 365-Day Daily Completion Heatmap + Day-of-Week Finishes */}
          <CompletionHeatmap
            games={games}
            year={activeYear}
            dayOfWeekBreakdown={deep.dayOfWeekBreakdown}
            datedFullCompletionCount={deep.datedFullCompletionCount}
            onSelectGame={onSelectGame}
          />
        </>
      )}

      {/* Completion Length + Playstyle Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section aria-labelledby="length-heading" className="console-panel p-5 sm:p-6">
          <h2 id="length-heading" className="text-lg font-bold text-[#F1F5F9]">
            Completed Game Length Distribution
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5 mb-5">
            Playtime buckets for finished entries with logged hours
          </p>

          <div className="space-y-3.5">
            {analytics.completionLengthBuckets.map((bucket) => {
              const pct =
                bucket.count === 0
                  ? 0
                  : Math.max(3, Math.round((bucket.count / maxLengthBucket) * 100));
              return (
                <div key={bucket.id}>
                  <div className="flex items-baseline justify-between text-xs mb-1">
                    <span className="font-mono font-medium text-[#F1F5F9]">{bucket.label}</span>
                    <span className="font-mono text-[#94A3B8] tabular-nums">
                      <strong className="text-[#F1F5F9]">{bucket.count}</strong> games ·{' '}
                      {formatHoursDecimal(bucket.totalSeconds)}
                    </span>
                  </div>
                  <div className="h-3 bg-[#11141B] border border-[#2D364A]">
                    <div
                      className="h-full bg-sky-400/85"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="playstyle-heading" className="console-panel p-5 sm:p-6">
          <h2 id="playstyle-heading" className="text-lg font-bold text-[#F1F5F9]">
            Completion Playstyle Split
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5 mb-5">
            Highest logged HLTB completion category per finished game
          </p>

          <div className="space-y-3.5">
            {analytics.playstyleBreakdown.map((item) => {
              const pct =
                item.count === 0
                  ? 0
                  : Math.max(3, Math.round((item.count / maxPlaystyle) * 100));
              return (
                <div key={item.label}>
                  <div className="flex items-baseline justify-between text-xs mb-1">
                    <span className="font-medium text-[#F1F5F9]">{item.label}</span>
                    <span className="font-mono text-[#94A3B8] tabular-nums">
                      <strong className="text-[#F1F5F9]">{item.count}</strong> games
                      {item.totalSeconds > 0 && ` · ${formatHoursDecimal(item.totalSeconds)}`}
                    </span>
                  </div>
                  <div className="h-3 bg-[#11141B] border border-[#2D364A]">
                    <div
                      className="h-full bg-[#F5A623]/85"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
