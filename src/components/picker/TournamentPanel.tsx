import { Bookmark, RotateCcw, Swords, Trophy, Undo2 } from 'lucide-react';
import { GameEntry, TournamentMatchup, TournamentState } from '../../types/hltb';
import { formatDaysAgo, formatDuration } from '../../utils/csvParser';
import { STATUS_COLORS } from '../../utils/statusTheme';

export type BracketSizeChoice = 8 | 16 | 32 | 'all';

interface TournamentProgress {
  completedVotes: number;
  totalVotesNeeded: number;
  percent: number;
  currentRoundLabel: string;
}

interface TournamentPanelProps {
  tournament: TournamentState | null;
  filteredCandidates: GameEntry[];
  bracketSize: BracketSizeChoice;
  tournamentError: string | null;
  currentMatchup: TournamentMatchup | null;
  progress: TournamentProgress | null;
  shortlistedIds: string[];
  onBracketSizeChange: (size: BracketSizeChoice) => void;
  onStartTournament: () => void;
  onVote: (side: 'left' | 'right') => void;
  onUndo: () => void;
  onResetTournament: () => void;
  onToggleShortlist: (gameId: string) => void;
  onSelectGame: (game: GameEntry) => void;
}

export function TournamentPanel({
  tournament,
  filteredCandidates,
  bracketSize,
  tournamentError,
  currentMatchup,
  progress,
  shortlistedIds,
  onBracketSizeChange,
  onStartTournament,
  onVote,
  onUndo,
  onResetTournament,
  onToggleShortlist,
  onSelectGame,
}: TournamentPanelProps) {
  const effectiveEntrantCount =
    bracketSize === 'all'
      ? filteredCandidates.length
      : Math.min(filteredCandidates.length, bracketSize);

  return (
    <section
      id="picker-panel-tournament"
      role="tabpanel"
      aria-labelledby="picker-tab-tournament"
      className="console-panel p-5 sm:p-6"
    >
      {!tournament ? (
        /* Tournament Setup */
        <div className="space-y-6">
          <div>
            <h2 id="tournament-heading" className="text-xl font-bold text-[#F1F5F9]">
              Head-to-Head Elimination Bracket
            </h2>
            <p className="mt-1 text-sm text-[#94A3B8]">
              Pit games from your filtered pool against each other 1-on-1 until a single champion
              remains. Use mouse clicks or arrow keys (
              <span className="font-mono text-[#F1F5F9]">←</span> /{' '}
              <span className="font-mono text-[#F1F5F9]">→</span>,{' '}
              <span className="font-mono text-[#F1F5F9]">Z</span> to undo).
            </p>
          </div>

          <div>
            <span className="block text-xs text-[#94A3B8] mb-2">Bracket Size</span>
            <div className="flex flex-wrap gap-2">
              {([8, 16, 32, 'all'] as const).map((size) => {
                const label =
                  size === 'all'
                    ? `All Eligible (${filteredCandidates.length})`
                    : `${size} Games`;
                const disabled =
                  size === 'all'
                    ? filteredCandidates.length < 2
                    : filteredCandidates.length < size;
                const active = bracketSize === size;
                return (
                  <button
                    key={String(size)}
                    type="button"
                    disabled={disabled}
                    onClick={() => onBracketSizeChange(size)}
                    className={`px-4 py-2 text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      active
                        ? 'bg-[#232A3A] text-[#F5A623] border-[#F5A623]'
                        : 'bg-[#141822] text-[#94A3B8] border-[#2D364A] hover:text-[#F1F5F9]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {tournamentError && (
            <p className="text-xs text-rose-400" role="alert">
              {tournamentError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#2D364A]">
            <div className="text-xs text-[#94A3B8] font-mono tabular-nums">
              Pool ready: {filteredCandidates.length} eligible games ·{' '}
              {Math.max(0, effectiveEntrantCount - 1)} quick matchups
            </div>
            <button
              type="button"
              disabled={filteredCandidates.length < 2}
              onClick={onStartTournament}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#11141B] bg-[#F5A623] hover:bg-[#FBBF49] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <Swords className="w-4 h-4" aria-hidden="true" />
              <span>Start Tournament</span>
            </button>
          </div>
        </div>
      ) : tournament.status === 'active' && currentMatchup && currentMatchup.right && progress ? (
        /* Active Matchup Arena */
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="tournament-heading" className="text-lg font-bold text-[#F5A623]">
                {progress.currentRoundLabel}
              </h2>
              <p className="text-xs text-[#94A3B8] font-mono tabular-nums">
                Match {progress.completedVotes + 1} of {progress.totalVotesNeeded} (
                {progress.percent}% complete)
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={tournament.history.length === 0}
                onClick={onUndo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#F1F5F9] bg-[#141822] border border-[#2D364A] hover:border-[#3E4B66] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Undo (Z)</span>
              </button>
              <button
                type="button"
                onClick={onResetTournament}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#94A3B8] bg-[#141822] border border-[#2D364A] hover:text-[#F1F5F9] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="h-2 w-full bg-[#11141B] border border-[#2D364A]">
            <div
              className="h-full bg-[#F5A623] transition-all"
              style={{ width: `${progress.percent}%` }}
            />
          </div>

          {/* Side-by-Side VS Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            {(
              [
                { side: 'left' as const, game: currentMatchup.left, keyHint: '1 / ←' },
                { side: 'right' as const, game: currentMatchup.right, keyHint: '2 / →' },
              ] as const
            ).map(({ side, game, keyHint }) => {
              const theme = STATUS_COLORS[game.primaryStatus];
              return (
                <div
                  key={game.id}
                  className="console-slot p-5 flex flex-col justify-between gap-4 hover:border-[#F5A623]/70 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`font-semibold ${theme.text}`}>{game.primaryStatus}</span>
                      <span className="font-mono text-[#64748B]">Key {keyHint}</span>
                    </div>

                    <h3 className="mt-2.5 text-xl font-bold text-[#F1F5F9] leading-snug">
                      {game.title}
                    </h3>

                    <div className="mt-2 text-xs text-[#94A3B8]">
                      <span>{game.platform}</span>
                      <span aria-hidden="true" className="mx-1.5 text-[#475569]">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-[#F1F5F9]">
                        {game.effectivePlaytimeSeconds > 0
                          ? `${formatDuration(game.effectivePlaytimeSeconds)} played`
                          : 'Unstarted'}
                      </span>
                    </div>

                    <div className="mt-1.5 font-mono text-[11px] text-[#64748B] tabular-nums">
                      Added {game.addedAt.slice(0, 10) || '—'} ({formatDaysAgo(game.backlogAgeDays)}{' '}
                      ago)
                    </div>

                    {game.generalNotes && (
                      <p className="mt-3 pt-3 border-t border-[#2D364A] text-xs text-[#CBD5E1] line-clamp-3 whitespace-pre-wrap">
                        {game.generalNotes}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onVote(side)}
                      className="flex-1 py-2.5 px-4 text-xs font-semibold text-[#11141B] bg-[#F5A623] hover:bg-[#FBBF49] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623]"
                    >
                      Pick This Game
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectGame(game)}
                      className="py-2.5 px-3 text-xs font-medium text-[#94A3B8] bg-[#141822] border border-[#2D364A] hover:text-[#F1F5F9] cursor-pointer"
                    >
                      Notes
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : tournament.champion ? (
        /* Champion Screen */
        <div className="space-y-6">
          <div className="console-scanband p-6 bg-[#141822] border border-[#F5A623]/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F5A623]">
                <Trophy className="w-4 h-4" aria-hidden="true" />
                <span>Tournament Champion ({tournament.entrants.length} Entrants)</span>
              </div>

              {tournament.history.length > 0 && (
                <button
                  type="button"
                  onClick={onUndo}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-[#F1F5F9] bg-[#1A1F2B] border border-[#2D364A] hover:border-[#F5A623]/60 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Undo Final Vote (Z)</span>
                </button>
              )}
            </div>

            <h2
              id="tournament-heading"
              className="mt-2 text-2xl sm:text-3xl font-bold text-[#F1F5F9]"
            >
              {tournament.champion.title}
            </h2>

            <div className="mt-2 text-sm text-[#94A3B8]">
              <span className={STATUS_COLORS[tournament.champion.primaryStatus].text}>
                {tournament.champion.primaryStatus}
              </span>
              <span aria-hidden="true" className="mx-2 text-[#475569]">
                ·
              </span>
              <span>{tournament.champion.platform}</span>
              <span aria-hidden="true" className="mx-2 text-[#475569]">
                ·
              </span>
              <span className="font-mono tabular-nums text-[#F1F5F9]">
                {tournament.champion.effectivePlaytimeSeconds > 0
                  ? `${formatDuration(tournament.champion.effectivePlaytimeSeconds)} logged`
                  : 'Unstarted'}
              </span>
            </div>

            {tournament.champion.generalNotes && (
              <p className="mt-4 pt-3 border-t border-[#2D364A] text-xs text-[#CBD5E1] whitespace-pre-wrap">
                {tournament.champion.generalNotes}
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onToggleShortlist(tournament.champion!.id)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#11141B] bg-[#F5A623] hover:bg-[#FBBF49] cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {shortlistedIds.includes(tournament.champion.id)
                    ? 'Pinned in Shortlist'
                    : 'Pin to Shortlist'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSelectGame(tournament.champion!)}
                className="px-4 py-2 text-xs font-medium text-[#F1F5F9] bg-[#1A1F2B] border border-[#2D364A] hover:border-[#3E4B66] cursor-pointer"
              >
                Open Full Details
              </button>

              <button
                type="button"
                onClick={onStartTournament}
                className="px-4 py-2 text-xs font-medium text-[#94A3B8] bg-[#1A1F2B] border border-[#2D364A] hover:text-[#F1F5F9] cursor-pointer"
              >
                New Bracket
              </button>
            </div>
          </div>

          {/* Path to Victory */}
          <div>
            <h3 className="text-sm font-bold text-[#F1F5F9] mb-3">Path to Victory</h3>
            <div className="divide-y divide-[#2D364A] bg-[#141822] border border-[#2D364A]">
              {tournament.championPath.map((step, idx) => (
                <div
                  key={`${step.roundLabel}-${idx}`}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <span className="font-mono text-[#F5A623]">{step.roundLabel}</span>
                  <span className="text-[#94A3B8]">
                    Defeated <strong className="text-[#F1F5F9]">{step.defeated.title}</strong>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
