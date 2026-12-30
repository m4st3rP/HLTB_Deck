import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  GameEntry,
  LibraryAnalytics,
  PoolMode,
} from '../types/hltb';
import {
  formatDaysAgo,
  formatDuration,
  formatHoursDecimal,
} from '../utils/csvParser';

interface BacklogViewProps {
  analytics: LibraryAnalytics;
  onSelectGame: (game: GameEntry) => void;
  onJumpToPicker: (poolMode: PoolMode) => void;
}

export function BacklogView({
  analytics,
  onSelectGame,
  onJumpToPicker,
}: BacklogViewProps) {
  const [pausedSort, setPausedSort] = useState<'hours' | 'stale'>('hours');

  const sortedPaused = [...analytics.pausedGames].sort((a, b) =>
    pausedSort === 'hours'
      ? b.effectivePlaytimeSeconds - a.effectivePlaytimeSeconds
      : (b.pausedStaleDays ?? -1) - (a.pausedStaleDays ?? -1)
  );

  const maxAgeBucket = Math.max(
    1,
    ...analytics.backlogAgeBuckets.map((b) => b.count)
  );

  const maxDropBucket = Math.max(
    1,
    ...analytics.retirementDropBuckets.map((b) => b.count)
  );

  const validBacklogAges = analytics.oldestBacklogGames
    .map((g) => g.backlogAgeDays)
    .filter((d): d is number => d !== null)
    .sort((a, b) => a - b);

  const avgBacklogAgeDays =
    validBacklogAges.length > 0
      ? Math.round(
          validBacklogAges.reduce((sum, d) => sum + d, 0) / validBacklogAges.length
        )
      : 0;

  const medianBacklogAgeDays =
    validBacklogAges.length > 0
      ? validBacklogAges[Math.floor(validBacklogAges.length / 2)]
      : 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#2D364A] pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F1F5F9]">
            Backlog Age &amp; Paused Diagnostics
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B8]">
            <span className="font-mono text-indigo-300 tabular-nums">
              {analytics.pureBacklogCount} unstarted backlog
            </span>
            <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
            <span className="font-mono text-amber-400 tabular-nums">
              {analytics.pausedCount} paused ({formatHoursDecimal(analytics.totalPausedSeconds)} sunk)
            </span>
            <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
            <span>Median wait: {formatDaysAgo(medianBacklogAgeDays)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onJumpToPicker('paused')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-amber-400 bg-[#1A1F2B] border border-amber-500/50 hover:bg-[#232A3A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Resume a Paused Game</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onJumpToPicker('both')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#11141B] bg-[#F5A623] hover:bg-[#FBBF49] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Pick Next Game</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Top Row: Backlog Age Distribution + Oldest Dust Collectors */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section
          aria-labelledby="age-heading"
          className="console-panel p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between"
        >
          <div>
            <h2 id="age-heading" className="text-lg font-bold text-[#F1F5F9]">
              Backlog Waiting Time
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5 mb-5">
              Time since unstarted backlog entries were added to HLTB
            </p>

            <div className="space-y-4">
              {analytics.backlogAgeBuckets.map((bucket) => {
                const pct =
                  bucket.count === 0
                    ? 0
                    : Math.max(3, Math.round((bucket.count / maxAgeBucket) * 100));
                return (
                  <div key={bucket.id}>
                    <div className="flex items-baseline justify-between text-xs mb-1">
                      <span className="font-mono text-[#F1F5F9]">{bucket.label}</span>
                      <span className="font-mono text-[#94A3B8] tabular-nums">
                        <strong className="text-[#F1F5F9]">{bucket.count}</strong> games
                      </span>
                    </div>
                    <div className="h-3 bg-[#11141B] border border-[#2D364A]">
                      <div
                        className="h-full bg-indigo-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#2D364A] flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Average backlog age</span>
            <span className="font-mono font-semibold text-[#F1F5F9] tabular-nums">
              {formatDaysAgo(avgBacklogAgeDays)}
            </span>
          </div>
        </section>

        <section
          aria-labelledby="oldest-heading"
          className="console-panel p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 id="oldest-heading" className="text-lg font-bold text-[#F1F5F9]">
                Oldest Unstarted Backlog Entries
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Games waiting the longest since you added them
              </p>
            </div>
            <button
              type="button"
              onClick={() => onJumpToPicker('backlog')}
              className="text-xs font-medium text-[#F5A623] hover:text-[#FBBF49] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Run Backlog Picker
            </button>
          </div>

          <div className="divide-y divide-[#2D364A]/70 max-h-80 overflow-y-auto pr-1 pb-2">
            {analytics.oldestBacklogGames.slice(0, 15).map((game, idx) => (
              <button
                key={game.id}
                type="button"
                onClick={() => onSelectGame(game)}
                className="w-full py-2.5 px-2 flex items-center justify-between gap-3 text-left hover:bg-[#232A3A]/60 transition-colors cursor-pointer"
              >
                <div className="flex items-baseline gap-3 min-w-0">
                  <span className="font-mono text-xs text-[#64748B] w-5 tabular-nums shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#F1F5F9] truncate">
                      {game.title}
                    </div>
                    <div className="text-xs text-[#94A3B8] font-mono tabular-nums">
                      Added {game.addedAt.slice(0, 10) || '—'} · {game.platform}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold text-indigo-300 tabular-nums shrink-0">
                  {formatDaysAgo(game.backlogAgeDays)}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Paused Progress Leaderboard */}
      <section aria-labelledby="paused-heading" className="console-panel p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 id="paused-heading" className="text-lg font-bold text-[#F1F5F9]">
              Paused Queue &amp; Sunk Progress
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Started games currently on hold ({formatHoursDecimal(analytics.totalPausedSeconds)} already invested)
            </p>
          </div>

          <div className="inline-flex bg-[#11141B] border border-[#2D364A] p-0.5">
            <button
              type="button"
              onClick={() => setPausedSort('hours')}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                pausedSort === 'hours'
                  ? 'bg-[#232A3A] text-[#F5A623]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              Most Hours Invested
            </button>
            <button
              type="button"
              onClick={() => setPausedSort('stale')}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                pausedSort === 'stale'
                  ? 'bg-[#232A3A] text-[#F5A623]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              Longest On Hold
            </button>
          </div>
        </div>

        {sortedPaused.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">No paused games found in this CSV.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#2D364A] text-xs text-[#94A3B8]">
                  <th className="py-2.5 pr-4 font-medium">Game</th>
                  <th className="py-2.5 px-3 font-medium">Platform</th>
                  <th className="py-2.5 px-3 font-medium text-right">Logged Time</th>
                  <th className="py-2.5 px-3 font-medium text-right">Last Updated</th>
                  <th className="py-2.5 pl-3 font-medium text-right">On Hold</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2D364A]/60 text-sm">
                {sortedPaused.map((game) => (
                  <tr
                    key={game.id}
                    className="hover:bg-[#232A3A]/60 transition-colors"
                  >
                    <td className="py-2.5 pr-4">
                      <button
                        type="button"
                        onClick={() => onSelectGame(game)}
                        className="text-left font-medium text-[#F1F5F9] hover:text-[#F5A623] transition-colors cursor-pointer"
                      >
                        {game.title}
                      </button>
                      {game.generalNotes && (
                        <div className="text-xs text-[#64748B] truncate max-w-md mt-0.5">
                          {game.generalNotes.replace(/\s+/g, ' ')}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-[#94A3B8] whitespace-nowrap">
                      {game.platform}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-amber-400 text-right tabular-nums whitespace-nowrap">
                      {formatDuration(game.effectivePlaytimeSeconds)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-[#94A3B8] text-right tabular-nums whitespace-nowrap">
                      {game.updatedAt.slice(0, 10) || '—'}
                    </td>
                    <td className="py-2.5 pl-3 font-mono text-xs text-[#F1F5F9] text-right tabular-nums whitespace-nowrap">
                      {formatDaysAgo(game.pausedStaleDays)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Retirement Drop-Off Funnel */}
      <section aria-labelledby="drop-heading" className="console-panel p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
          <div>
            <h2 id="drop-heading" className="text-lg font-bold text-[#F1F5F9]">
              Retirement Drop-Off Pattern
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              How much playtime was logged before retiring ({analytics.retiredCount} retired entries)
            </p>
          </div>
          <span className="font-mono text-xs text-rose-400 tabular-nums">
            {analytics.completionRatePercent}% overall finish rate
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          {analytics.retirementDropBuckets.map((bucket) => {
            const pct =
              bucket.count === 0
                ? 0
                : Math.max(6, Math.round((bucket.count / maxDropBucket) * 100));
            return (
              <div
                key={bucket.id}
                className="p-3.5 bg-[#141822] border border-[#2D364A] flex flex-col justify-between"
              >
                <div className="text-xs text-[#94A3B8]">{bucket.label}</div>
                <div className="mt-2 font-mono text-xl font-semibold text-[#F1F5F9] tabular-nums">
                  {bucket.count}
                </div>
                <div className="mt-2 h-2 bg-[#11141B] border border-[#2D364A]">
                  <div
                    className="h-full bg-rose-500/80"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Backlog Burn Rate (Added vs. Cleared by Year) */}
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
                        {row.completedCount}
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

      {/* Shelf-to-Start Wait Insights (Added -> Start Date) */}
      <section aria-labelledby="shelf-heading" className="console-panel p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
          <div>
            <h2 id="shelf-heading" className="text-lg font-bold text-[#F1F5F9]">
              Shelf-to-Start Wait Insights
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Finish rates and review scores by how long games sat between Added and Start Date
            </p>
          </div>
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
    </div>
  );
}
