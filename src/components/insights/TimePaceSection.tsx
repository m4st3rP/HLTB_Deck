import { DeepAnalytics, GameEntry, LibraryAnalytics } from '../../types/hltb';
import { formatDuration, formatHoursDecimal } from '../../utils/csvParser';
import { STATUS_COLORS } from '../../utils/statusTheme';
import { CumulativeGrowthChart } from './CumulativeGrowthChart';

interface TimePaceSectionProps {
  analytics: LibraryAnalytics;
  deep: DeepAnalytics;
  onSelectGame: (game: GameEntry) => void;
}

export function TimePaceSection({
  analytics,
  deep,
  onSelectGame,
}: TimePaceSectionProps) {
  const maxSeasonalCount = Math.max(
    1,
    ...analytics.seasonalRhythm.map((m) => m.completedCount)
  );

  const { socialSpeedrun } = deep;

  return (
    <div className="space-y-6">
      {/* 1. Cumulative Lifetime Growth Curve */}
      <CumulativeGrowthChart points={deep.cumulativeGrowth} />

      {/* 2. All-Time Seasonal Rhythm & Streaks (moved from Timelines) */}
      <section aria-labelledby="seasonal-heading" className="console-panel p-5 sm:p-6 space-y-5">
        <div>
          <h2 id="seasonal-heading" className="text-lg font-bold text-[#F1F5F9]">
            All-Time Seasonal Rhythm &amp; Streaks
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Completions aggregated by calendar month across every dated year
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 bg-[#141822] border border-[#2D364A]">
            <div className="text-xs text-[#94A3B8]">Longest Monthly Streak</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-[#F5A623] tabular-nums">
              {analytics.monthlyStreak.longestStreakMonths > 0
                ? `${analytics.monthlyStreak.longestStreakMonths} mo`
                : '—'}
            </div>
            <div className="mt-1 font-mono text-[11px] text-[#64748B]">
              {analytics.monthlyStreak.streakStartLabel && analytics.monthlyStreak.streakEndLabel
                ? `${analytics.monthlyStreak.streakStartLabel} → ${analytics.monthlyStreak.streakEndLabel}`
                : 'No month-dated completions'}
            </div>
          </div>

          <div className="p-4 bg-[#141822] border border-[#2D364A]">
            <div className="text-xs text-[#94A3B8]">Best Single Month Ever</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
              {analytics.monthlyStreak.bestMonthLabel ?? '—'}
            </div>
            <div className="mt-1 font-mono text-[11px] text-[#64748B] tabular-nums">
              {analytics.monthlyStreak.bestMonthCount > 0
                ? `${analytics.monthlyStreak.bestMonthCount} games · ${formatHoursDecimal(analytics.monthlyStreak.bestMonthSeconds)}`
                : '—'}
            </div>
          </div>

          <div className="p-4 bg-[#141822] border border-[#2D364A]">
            <div className="text-xs text-[#94A3B8]">Peak Gaming Season</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-sky-400">
              {analytics.monthlyStreak.busiestSeasonLabel?.split(' ')[0] ?? '—'}
            </div>
            <div className="mt-1 font-mono text-[11px] text-[#64748B] tabular-nums">
              {analytics.monthlyStreak.busiestSeasonLabel
                ? `${analytics.monthlyStreak.busiestSeasonLabel} · ${analytics.monthlyStreak.busiestSeasonCount} beat`
                : '—'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-2">
          {analytics.seasonalRhythm.map((m) => {
            const pct =
              m.completedCount === 0
                ? 0
                : Math.max(8, Math.round((m.completedCount / maxSeasonalCount) * 100));
            return (
              <div
                key={m.month}
                className="p-2.5 bg-[#141822] border border-[#2D364A] flex flex-col justify-between"
              >
                <div className="text-[11px] text-[#94A3B8]">{m.label}</div>
                <div className="my-2 h-12 flex items-end">
                  <div
                    className="w-full bg-[#F5A623]/80"
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <div className="font-mono text-xs font-semibold text-[#F1F5F9] tabular-nums">
                  {m.completedCount}
                </div>
                <div className="font-mono text-[10px] text-[#64748B] tabular-nums">
                  {m.completedSeconds > 0 ? formatHoursDecimal(m.completedSeconds) : '—'}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Campaign Pace & Intensity (moved from Timelines) */}
      <section aria-labelledby="pace-heading" className="console-panel p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="pace-heading" className="text-lg font-bold text-[#F1F5F9]">
              Campaign Pace &amp; Intensity
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Real-world calendar span from Start Date to Completion Date ({analytics.campaignPace.timedCampaignCount} fully dated runs)
            </p>
          </div>
          {analytics.campaignPace.medianDays !== null && (
            <div className="font-mono text-xs text-[#94A3B8] tabular-nums">
              Median run:{' '}
              <strong className="text-[#F1F5F9]">{analytics.campaignPace.medianDays}d</strong>
              {analytics.campaignPace.medianHoursPerDay !== null && (
                <>
                  <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
                  Median pace:{' '}
                  <strong className="text-[#F5A623]">
                    {analytics.campaignPace.medianHoursPerDay}h/day
                  </strong>
                </>
              )}
            </div>
          )}
        </div>

        {analytics.campaignPace.timedCampaignCount === 0 ? (
          <p className="text-xs text-[#94A3B8]">
            Add both full Start Dates and Completion Dates on HowLongToBeat to track real-world
            campaign duration and daily pace.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <h3 className="text-xs font-bold text-[#F5A623] uppercase tracking-wider mb-3">
                Fastest High-Hour Marathons (5h+ games)
              </h3>
              {analytics.campaignPace.fastestMarathons.length === 0 ? (
                <p className="text-xs text-[#64748B]">No 5h+ fully dated marathons found.</p>
              ) : (
                <div className="divide-y divide-[#2D364A]/70 bg-[#141822] border border-[#2D364A]">
                  {analytics.campaignPace.fastestMarathons.map((entry) => (
                    <button
                      key={entry.game.id}
                      type="button"
                      onClick={() => onSelectGame(entry.game)}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#232A3A]/60 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#F1F5F9] truncate">
                          {entry.game.title}
                        </div>
                        <div className="text-[11px] text-[#94A3B8] font-mono tabular-nums">
                          {formatDuration(entry.game.effectivePlaytimeSeconds)} in {entry.calendarDays}d
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#F5A623] tabular-nums shrink-0">
                        {entry.hoursPerDay}h/day
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-bold text-sky-400 uppercase tracking-wider mb-3">
                Longest Slow-Burn Playthroughs
              </h3>
              {analytics.campaignPace.longestSlowBurns.length === 0 ? (
                <p className="text-xs text-[#64748B]">No multi-week campaigns recorded.</p>
              ) : (
                <div className="divide-y divide-[#2D364A]/70 bg-[#141822] border border-[#2D364A]">
                  {analytics.campaignPace.longestSlowBurns.map((entry) => (
                    <button
                      key={entry.game.id}
                      type="button"
                      onClick={() => onSelectGame(entry.game)}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#232A3A]/60 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#F1F5F9] truncate">
                          {entry.game.title}
                        </div>
                        <div className="text-[11px] text-[#94A3B8] font-mono tabular-nums">
                          {entry.game.startDate.raw} → {entry.game.completionDate.raw}
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-sky-400 tabular-nums shrink-0">
                        {entry.calendarDays.toLocaleString()}d
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 4. Playtime Concentration + All-Time Marathon Leaderboard (moved from Overview) */}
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
          <div className="mb-4">
            <h2 id="marathon-heading" className="text-lg font-bold text-[#F1F5F9]">
              All-Time Marathon Leaderboard
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Highest logged playtime across {analytics.playtimeConcentration.timedGameCount} timed entries
            </p>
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

      {/* 5. Solo vs. Social (Co-Op / Multi-Player) & Speedrun Spotlight */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section
          aria-labelledby="social-heading"
          className="console-panel p-5 sm:p-6 lg:col-span-7 flex flex-col justify-between"
        >
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
              <div>
                <h2 id="social-heading" className="text-lg font-bold text-[#F1F5F9]">
                  Solo vs. Social Gaming (Co-Op &amp; Multi-Player)
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Hours logged in Co-Op and Multi-Player columns compared to solo play
                </p>
              </div>
              <span className="font-mono text-xs text-sky-400 tabular-nums">
                {socialSpeedrun.socialSharePercent}% social
              </span>
            </div>

            <div
              className="h-4 w-full flex overflow-hidden bg-[#11141B] border border-[#2D364A]"
              role="img"
              aria-label="Solo versus social playtime bar"
            >
              <div
                style={{ width: `${socialSpeedrun.soloSharePercent}%` }}
                className="h-full bg-[#F5A623]/85 border-r border-[#11141B]"
                title={`Solo: ${formatHoursDecimal(socialSpeedrun.soloSeconds)} (${socialSpeedrun.soloSharePercent}%)`}
              />
              <div
                style={{ width: `${socialSpeedrun.socialSharePercent}%` }}
                className="h-full bg-sky-400"
                title={`Social: ${formatHoursDecimal(socialSpeedrun.socialSeconds)} (${socialSpeedrun.socialSharePercent}%)`}
              />
            </div>

            <div className="mt-3 grid grid-cols-3 gap-3 text-xs font-mono tabular-nums">
              <div className="p-3 bg-[#141822] border border-[#2D364A]">
                <div className="text-[#94A3B8] font-sans">Solo Playtime</div>
                <div className="mt-1 text-base font-semibold text-[#F5A623]">
                  {formatHoursDecimal(socialSpeedrun.soloSeconds)}
                </div>
              </div>
              <div className="p-3 bg-[#141822] border border-[#2D364A]">
                <div className="text-[#94A3B8] font-sans">Co-Op</div>
                <div className="mt-1 text-base font-semibold text-sky-400">
                  {formatHoursDecimal(socialSpeedrun.coOpSeconds)}
                </div>
              </div>
              <div className="p-3 bg-[#141822] border border-[#2D364A]">
                <div className="text-[#94A3B8] font-sans">Multi-Player</div>
                <div className="mt-1 text-base font-semibold text-indigo-300">
                  {formatHoursDecimal(socialSpeedrun.multiPlayerSeconds)}
                </div>
              </div>
            </div>

            {socialSpeedrun.topSocialGames.length === 0 ? (
              <p className="mt-4 text-xs text-[#64748B]">
                No Co-Op or Multi-Player hours were logged in this CSV export.
              </p>
            ) : (
              <div className="mt-4 pt-3 border-t border-[#2D364A] divide-y divide-[#2D364A]/70">
                {socialSpeedrun.topSocialGames.slice(0, 5).map((item) => (
                  <button
                    key={item.game.id}
                    type="button"
                    onClick={() => onSelectGame(item.game)}
                    className="w-full py-2 px-2 -mx-2 flex items-center justify-between gap-3 text-left hover:bg-[#232A3A]/60 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#F1F5F9] truncate">
                        {item.game.title}
                      </div>
                      <div className="text-[11px] text-[#94A3B8] font-mono tabular-nums">
                        {item.coOpSeconds > 0 && `Co-Op ${formatDuration(item.coOpSeconds, true)}`}
                        {item.coOpSeconds > 0 && item.multiPlayerSeconds > 0 && ' · '}
                        {item.multiPlayerSeconds > 0 &&
                          `MP ${formatDuration(item.multiPlayerSeconds, true)}`}
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-sky-400 tabular-nums shrink-0">
                      {formatDuration(item.socialSeconds, true)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <section
          aria-labelledby="speedrun-heading"
          className="console-panel p-5 sm:p-6 lg:col-span-5 flex flex-col"
        >
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 id="speedrun-heading" className="text-lg font-bold text-[#F1F5F9]">
                Speedrun Spotlight
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Entries with logged Speed Any% or Speed 100% times
              </p>
            </div>
            <span className="font-mono text-xs text-emerald-400 tabular-nums">
              {socialSpeedrun.speedrunGames.length} runs
            </span>
          </div>

          {socialSpeedrun.speedrunGames.length === 0 ? (
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              No Speed Any% or Speed 100% times were logged in this CSV export. Record speedrun
              times on HowLongToBeat to see your personal best splits here.
            </p>
          ) : (
            <div className="divide-y divide-[#2D364A]/70 flex-1">
              {socialSpeedrun.speedrunGames.slice(0, 8).map((item) => (
                <button
                  key={item.game.id}
                  type="button"
                  onClick={() => onSelectGame(item.game)}
                  className="w-full py-2.5 px-2 -mx-2 flex items-center justify-between gap-3 text-left hover:bg-[#232A3A]/60 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#F1F5F9] truncate">
                      {item.game.title}
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">{item.game.platform}</div>
                  </div>
                  <div className="text-right font-mono text-xs tabular-nums shrink-0">
                    {item.speedAnySeconds > 0 && (
                      <div className="text-emerald-400">
                        Any% {formatDuration(item.speedAnySeconds)}
                      </div>
                    )}
                    {item.speed100Seconds > 0 && (
                      <div className="text-[#F5A623]">
                        100% {formatDuration(item.speed100Seconds)}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
