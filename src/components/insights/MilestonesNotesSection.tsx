import {
  DeepAnalytics,
  GameEntry,
  LibraryAnalytics,
  LibraryDrilldownFilter,
} from '../../types/hltb';
import { formatDuration } from '../../utils/csvParser';

interface MilestonesNotesSectionProps {
  analytics: LibraryAnalytics;
  deep: DeepAnalytics;
  onSelectGame: (game: GameEntry) => void;
  onDrilldownLibrary: (filter: LibraryDrilldownFilter) => void;
}

export function MilestonesNotesSection({
  analytics,
  deep,
  onSelectGame,
  onDrilldownLibrary,
}: MilestonesNotesSectionProps) {
  const { notesMining } = deep;

  return (
    <div className="space-y-6">
      {/* 1. Personal GOTY & Year's Boss Timeline */}
      <section aria-labelledby="goty-heading" className="console-panel p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
          <div>
            <h2 id="goty-heading" className="text-lg font-bold text-[#F1F5F9]">
              Personal GOTY &amp; &ldquo;Year&rsquo;s Boss&rdquo; Timeline
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Each year&rsquo;s highest-rated completion alongside the longest single game you conquered
            </p>
          </div>
          <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
            {deep.yearlyHighlights.length} years
          </span>
        </div>

        {deep.yearlyHighlights.length === 0 ? (
          <p className="text-xs text-[#94A3B8]">No dated completions available for yearly highlights.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#2D364A] text-xs text-[#94A3B8]">
                  <th className="py-2 pr-4 font-medium">Year</th>
                  <th className="py-2 px-3 font-medium">Personal GOTY (Highest Rated)</th>
                  <th className="py-2 pl-3 font-medium">Year&rsquo;s Boss (Longest Beat)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2D364A]/60 text-xs">
                {deep.yearlyHighlights.slice(0, 12).map((row) => (
                  <tr key={row.year} className="hover:bg-[#232A3A]/40">
                    <td className="py-3 pr-4 align-top font-mono whitespace-nowrap tabular-nums">
                      <div className="font-semibold text-[#F1F5F9]">{row.year}</div>
                      <div className="text-[11px] text-[#64748B]">{row.completedCount} beat</div>
                    </td>
                    <td className="py-3 px-3 align-top">
                      {row.gotyGames.length === 0 ? (
                        <span className="text-[#64748B]">No rated completions</span>
                      ) : (
                        <div className="space-y-1">
                          {row.gotyGames.slice(0, 2).map((g) => (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => onSelectGame(g)}
                              className="block text-left text-[#F1F5F9] hover:text-[#F5A623] font-medium cursor-pointer"
                            >
                              {g.title}{' '}
                              <span className="font-mono text-emerald-400 tabular-nums">
                                ({g.reviewScore}/100)
                              </span>
                            </button>
                          ))}
                          {row.gotyGames.length > 2 && (
                            <span className="text-[11px] text-[#64748B]">
                              +{row.gotyGames.length - 2} tied at {row.gotyScore}/100
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pl-3 align-top">
                      {row.bossGame ? (
                        <button
                          type="button"
                          onClick={() => onSelectGame(row.bossGame!)}
                          className="text-left text-[#F1F5F9] hover:text-[#F5A623] font-medium cursor-pointer"
                        >
                          {row.bossGame.title}{' '}
                          <span className="font-mono text-[#F5A623] tabular-nums">
                            ({formatDuration(row.bossGame.effectivePlaytimeSeconds)})
                          </span>
                        </button>
                      ) : (
                        <span className="text-[#64748B]">No timed completions</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 2. Hall of Completion Milestones + 3. Replays & Multi-Entry Titles (moved from Overview) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section
          aria-labelledby="milestones-heading"
          className="console-panel p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 id="milestones-heading" className="text-lg font-bold text-[#F1F5F9]">
                Hall of Completion Milestones
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Exact games that marked your #1, #10, #25, #50, #100+ chronological dated beats
              </p>
            </div>
            <span className="font-mono text-xs text-emerald-400 tabular-nums">
              {deep.milestones.length} unlocked
            </span>
          </div>

          {deep.milestones.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">
              No dated completions found to chart completion milestones.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {deep.milestones.map((m) => (
                <button
                  key={m.milestoneNumber}
                  type="button"
                  onClick={() => onSelectGame(m.game)}
                  className="text-left p-3.5 bg-[#141822] border border-[#2D364A] hover:border-[#F5A623]/60 transition-colors cursor-pointer flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-[#F5A623] tabular-nums">
                      #{m.milestoneNumber} Completion
                    </div>
                    <div className="mt-1 text-sm font-medium text-[#F1F5F9] truncate">
                      {m.game.title}
                    </div>
                    <div className="mt-0.5 text-[11px] font-mono text-[#94A3B8] tabular-nums">
                      {m.dateLabel} · {m.game.platform}
                    </div>
                  </div>
                  {m.game.reviewScore !== null && (
                    <span className="font-mono text-xs text-emerald-400 tabular-nums shrink-0">
                      {m.game.reviewScore}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>

        <section
          aria-labelledby="replays-heading"
          className="console-panel p-5 sm:p-6 lg:col-span-5"
        >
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
            <div className="divide-y divide-[#2D364A]/70 max-h-80 overflow-y-auto pr-1 pb-1">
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
      </div>

      {/* 4. Notes & Retirement Reason Mining */}
      <section aria-labelledby="notes-mining-heading" className="console-panel p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="notes-mining-heading" className="text-lg font-bold text-[#F1F5F9]">
              Notes &amp; Retirement Reason Mining
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Journaling coverage and top recurring keywords across your HLTB notes (click any term to search Library)
            </p>
          </div>
          <span className="font-mono text-xs text-[#F5A623] tabular-nums">
            {notesMining.noteCoveragePercent}% of library has notes ({notesMining.gamesWithAnyNotes})
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono tabular-nums">
          <div className="p-3.5 bg-[#141822] border border-[#2D364A]">
            <div className="text-[#94A3B8] font-sans">General Notes</div>
            <div className="mt-1 text-xl font-semibold text-[#F1F5F9]">
              {notesMining.gamesWithGeneralNotes}
            </div>
          </div>
          <div className="p-3.5 bg-[#141822] border border-[#2D364A]">
            <div className="text-[#94A3B8] font-sans">Review Notes</div>
            <div className="mt-1 text-xl font-semibold text-emerald-400">
              {notesMining.gamesWithReviewNotes}
            </div>
          </div>
          <div className="p-3.5 bg-[#141822] border border-[#2D364A]">
            <div className="text-[#94A3B8] font-sans">Retired Reasons</div>
            <div className="mt-1 text-xl font-semibold text-rose-400">
              {notesMining.gamesWithRetiredNotes}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Keywords (Retired + General) */}
          <div className="lg:col-span-6 space-y-4">
            <div>
              <h3 className="text-xs font-bold text-rose-400 uppercase tracking-wider mb-2.5">
                Top Recurring Retirement Themes
              </h3>
              {notesMining.retiredKeywords.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  No recurring keywords found in Retired Notes.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {notesMining.retiredKeywords.map((kw) => (
                    <button
                      key={`ret-${kw.word}`}
                      type="button"
                      onClick={() => onDrilldownLibrary({ status: 'Retired', search: kw.word })}
                      className="px-2.5 py-2 bg-[#141822] border border-[#2D364A] hover:border-rose-400/60 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                    >
                      <span className="text-[#F1F5F9] truncate">{kw.word}</span>
                      <span className="font-mono text-rose-400 tabular-nums shrink-0">
                        {kw.count}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-bold text-sky-400 uppercase tracking-wider mb-2.5">
                Top Recurring General Note Terms
              </h3>
              {notesMining.generalKeywords.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  No recurring keywords found in General Notes.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {notesMining.generalKeywords.map((kw) => (
                    <button
                      key={`gen-${kw.word}`}
                      type="button"
                      onClick={() => onDrilldownLibrary({ search: kw.word })}
                      className="px-2.5 py-2 bg-[#141822] border border-[#2D364A] hover:border-sky-400/60 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                    >
                      <span className="text-[#F1F5F9] truncate">{kw.word}</span>
                      <span className="font-mono text-sky-400 tabular-nums shrink-0">
                        {kw.count}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Longest Journaled Entries */}
          <div className="lg:col-span-6">
            <h3 className="text-xs font-bold text-[#F5A623] uppercase tracking-wider mb-2.5">
              Most Detailed Journaled Games
            </h3>
            {notesMining.longestNotesGames.length === 0 ? (
              <p className="text-xs text-[#64748B]">No notes recorded in this CSV.</p>
            ) : (
              <div className="divide-y divide-[#2D364A]/70 bg-[#141822] border border-[#2D364A]">
                {notesMining.longestNotesGames.map((item) => (
                  <button
                    key={item.game.id}
                    type="button"
                    onClick={() => onSelectGame(item.game)}
                    className="w-full p-3 text-left hover:bg-[#232A3A]/60 transition-colors cursor-pointer"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-medium text-[#F1F5F9] truncate">
                        {item.game.title}
                      </span>
                      <span className="font-mono text-[11px] text-[#F5A623] tabular-nums shrink-0">
                        {item.charCount.toLocaleString()} chars
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#94A3B8] line-clamp-2">
                      {item.excerpt}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
