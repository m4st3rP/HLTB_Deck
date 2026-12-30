import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Dices,
  EyeOff,
  RotateCcw,
  Swords,
  Trophy,
  Undo2,
  X,
} from 'lucide-react';
import {
  AgeBias,
  GameEntry,
  PickerPreferences,
  PoolMode,
  ProgressFilter,
  TournamentHistoryEntry,
  TournamentState,
  WeightedCandidate,
} from '../types/hltb';
import {
  formatDaysAgo,
  formatDuration,
} from '../utils/csvParser';
import {
  computeWeightedCandidates,
  createTournament,
  filterPickerCandidates,
  getCurrentMatchup,
  getEligibleDecisionGames,
  getTournamentProgress,
  pickWeightedCandidate,
  undoTournamentVote,
  voteTournamentMatchup,
} from '../utils/pickerEngine';
import { STATUS_COLORS } from '../utils/statusTheme';

interface NextGameViewProps {
  games: GameEntry[];
  prefs: PickerPreferences;
  initialPoolMode: PoolMode | null;
  onClearInitialPool: () => void;
  onUpdatePrefs: (updater: (prev: PickerPreferences) => PickerPreferences) => void;
  onSelectGame: (game: GameEntry) => void;
}

type PickerSubMode = 'tournament' | 'randomizer';
type BracketSizeChoice = 8 | 16 | 32 | 'all';

export function NextGameView({
  games,
  prefs,
  initialPoolMode,
  onClearInitialPool,
  onUpdatePrefs,
  onSelectGame,
}: NextGameViewProps) {
  const [subMode, setSubMode] = useState<PickerSubMode>('tournament');
  const [poolMode, setPoolMode] = useState<PoolMode>(prefs.poolMode);
  const [platformFilter, setPlatformFilter] = useState<string>('ALL');
  const [progressFilter, setProgressFilter] = useState<ProgressFilter>('any');
  const [searchQuery, setSearchQuery] = useState('');
  const [bracketSize, setBracketSize] = useState<BracketSizeChoice>(16);

  // Active tournament state
  const [tournament, setTournament] = useState<TournamentState | null>(null);
  const [tournamentError, setTournamentError] = useState<string | null>(null);

  // Weighted randomizer state
  const [isRolling, setIsRolling] = useState(false);
  const [rollingPreviewTitle, setRollingPreviewTitle] = useState<string | null>(null);
  const [pickedResult, setPickedResult] = useState<WeightedCandidate | null>(null);
  const rollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!initialPoolMode) return;
    setPoolMode(initialPoolMode);
    setTournament(null);
    onClearInitialPool();
  }, [initialPoolMode, onClearInitialPool]);

  useEffect(() => {
    return () => {
      if (rollTimerRef.current !== null) {
        window.clearInterval(rollTimerRef.current);
      }
    };
  }, []);

  const allEligible = useMemo(() => getEligibleDecisionGames(games), [games]);

  const eligiblePlatforms = useMemo(() => {
    const set = new Set(allEligible.map((g) => g.platform));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allEligible]);

  const filteredCandidates = useMemo(
    () =>
      filterPickerCandidates(games, {
        poolMode,
        platform: platformFilter,
        progressFilter,
        searchQuery,
        excludedIds: prefs.excludedIds,
      }),
    [games, poolMode, platformFilter, progressFilter, searchQuery, prefs.excludedIds]
  );

  const weightedCandidates = useMemo(
    () => computeWeightedCandidates(filteredCandidates, prefs.weights),
    [filteredCandidates, prefs.weights]
  );

  const gameById = useMemo(() => {
    const map = new Map<string, GameEntry>();
    games.forEach((g) => map.set(g.id, g));
    return map;
  }, [games]);

  const shortlistedGames = useMemo(
    () =>
      prefs.shortlistedIds
        .map((id) => gameById.get(id))
        .filter((g): g is GameEntry => Boolean(g)),
    [prefs.shortlistedIds, gameById]
  );

  const excludedGames = useMemo(
    () =>
      prefs.excludedIds
        .map((id) => gameById.get(id))
        .filter((g): g is GameEntry => Boolean(g)),
    [prefs.excludedIds, gameById]
  );

  const toggleShortlist = useCallback(
    (gameId: string) => {
      onUpdatePrefs((prev) => {
        const exists = prev.shortlistedIds.includes(gameId);
        return {
          ...prev,
          shortlistedIds: exists
            ? prev.shortlistedIds.filter((id) => id !== gameId)
            : [gameId, ...prev.shortlistedIds],
        };
      });
    },
    [onUpdatePrefs]
  );

  const toggleExclude = useCallback(
    (gameId: string) => {
      onUpdatePrefs((prev) => {
        const exists = prev.excludedIds.includes(gameId);
        return {
          ...prev,
          excludedIds: exists
            ? prev.excludedIds.filter((id) => id !== gameId)
            : [gameId, ...prev.excludedIds],
        };
      });
    },
    [onUpdatePrefs]
  );

  const recordChampionIfNew = useCallback(
    (nextState: TournamentState) => {
      if (nextState.status !== 'champion' || !nextState.champion) return;
      const entry: TournamentHistoryEntry = {
        id: `${Date.now()}-${nextState.champion.id}`,
        date: new Date().toISOString(),
        winnerId: nextState.champion.id,
        winnerTitle: nextState.champion.title,
        runnerUpTitle: nextState.runnerUp?.title ?? null,
        poolMode,
        entrantCount: nextState.entrants.length,
      };
      onUpdatePrefs((prev) => ({
        ...prev,
        tournamentHistory: [entry, ...prev.tournamentHistory].slice(0, 8),
      }));
    },
    [onUpdatePrefs, poolMode]
  );

  const lastRecordedTournamentRef = useRef<string | null>(null);

  const handleStartTournament = () => {
    setTournamentError(null);
    if (filteredCandidates.length < 2) {
      setTournamentError('Select filters with at least 2 eligible Backlog or Paused games.');
      return;
    }
    lastRecordedTournamentRef.current = null;
    const created = createTournament(filteredCandidates, bracketSize);
    setTournament(created);
  };

  const handleVote = useCallback(
    (side: 'left' | 'right') => {
      if (!tournament || tournament.status !== 'active') return;
      const next = voteTournamentMatchup(tournament, side);
      setTournament(next);
      if (next.status === 'champion' && next.champion) {
        const recordKey = `${next.entrants.length}-${next.champion.id}-${next.history.length}`;
        if (lastRecordedTournamentRef.current !== recordKey) {
          lastRecordedTournamentRef.current = recordKey;
          recordChampionIfNew(next);
        }
      }
    },
    [tournament, recordChampionIfNew]
  );

  const handleUndo = useCallback(() => {
    setTournament((prev) => (prev ? undoTournamentVote(prev) : prev));
  }, []);

  // Keyboard shortcuts for active tournament matchups (ArrowLeft/1, ArrowRight/2, Z to undo)
  useEffect(() => {
    if (subMode !== 'tournament' || !tournament || tournament.status !== 'active') {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === '1') {
        e.preventDefault();
        handleVote('left');
      } else if (e.key === 'ArrowRight' || e.key === '2') {
        e.preventDefault();
        handleVote('right');
      } else if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [subMode, tournament, handleVote, handleUndo]);

  const runWeightedRoll = useCallback(
    (overrideList?: WeightedCandidate[]) => {
      const list = overrideList ?? weightedCandidates;
      if (list.length === 0) return;

      if (rollTimerRef.current !== null) {
        window.clearInterval(rollTimerRef.current);
        rollTimerRef.current = null;
      }

      const winner = pickWeightedCandidate(list);
      if (!winner) return;

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (prefersReducedMotion || list.length === 1) {
        setIsRolling(false);
        setRollingPreviewTitle(null);
        setPickedResult(winner);
        return;
      }

      setIsRolling(true);
      let step = 0;
      const maxSteps = 9;
      rollTimerRef.current = window.setInterval(() => {
        step += 1;
        const preview = list[Math.floor(Math.random() * list.length)];
        setRollingPreviewTitle(preview.game.title);
        if (step >= maxSteps) {
          if (rollTimerRef.current !== null) {
            window.clearInterval(rollTimerRef.current);
            rollTimerRef.current = null;
          }
          setIsRolling(false);
          setRollingPreviewTitle(null);
          setPickedResult(winner);
        }
      }, 55);
    },
    [weightedCandidates]
  );

  const handleExcludeAndReroll = () => {
    if (!pickedResult) return;
    const excludeId = pickedResult.game.id;
    toggleExclude(excludeId);
    const remaining = filteredCandidates.filter((g) => g.id !== excludeId);
    const nextWeighted = computeWeightedCandidates(remaining, prefs.weights);
    if (nextWeighted.length === 0) {
      setPickedResult(null);
    } else {
      runWeightedRoll(nextWeighted);
    }
  };

  const handlePoolModeChange = (mode: PoolMode) => {
    setPoolMode(mode);
    setTournament(null);
    setPickedResult(null);
    onUpdatePrefs((prev) => ({ ...prev, poolMode: mode }));
  };

  const currentMatchup = tournament ? getCurrentMatchup(tournament) : null;
  const progress = tournament ? getTournamentProgress(tournament) : null;

  return (
    <div className="space-y-8">
      {/* Header + Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#2D364A] pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F1F5F9]">
            Next-Game Decision Studio
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B8]">
            Choose your next playthrough from{' '}
            <span className="font-mono text-[#F5A623] tabular-nums">
              {filteredCandidates.length}
            </span>{' '}
            matching Backlog &amp; Paused games
            {prefs.excludedIds.length > 0 && (
              <>
                <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
                <span className="font-mono tabular-nums">
                  {prefs.excludedIds.length} excluded
                </span>
              </>
            )}
          </p>
        </div>

        {/* Sub-Mode Segmented Control */}
        <div
          className="inline-flex bg-[#141822] border border-[#2D364A] p-1 self-start sm:self-auto"
          role="tablist"
          aria-label="Decision mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subMode === 'tournament'}
            onClick={() => setSubMode('tournament')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subMode === 'tournament'
                ? 'bg-[#F5A623] text-[#11141B]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            <Swords className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Head-to-Head Tournament</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subMode === 'randomizer'}
            onClick={() => setSubMode('randomizer')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subMode === 'randomizer'
                ? 'bg-[#F5A623] text-[#11141B]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            <Dices className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Weighted Randomizer</span>
          </button>
        </div>
      </div>

      {/* Shared Pool Filter Bar */}
      <section aria-label="Candidate pool filters" className="console-panel p-4 sm:p-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-4">
            <span className="block text-xs text-[#94A3B8] mb-1.5">Candidate Pool</span>
            <div className="inline-flex w-full bg-[#11141B] border border-[#2D364A] p-0.5">
              {(
                [
                  { id: 'both', label: 'Backlog + Paused' },
                  { id: 'backlog', label: 'Backlog Only' },
                  { id: 'paused', label: 'Paused Only' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handlePoolModeChange(opt.id)}
                  className={`flex-1 px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    poolMode === opt.id
                      ? 'bg-[#232A3A] text-[#F5A623]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="picker-platform" className="block text-xs text-[#94A3B8] mb-1.5">
              Platform
            </label>
            <select
              id="picker-platform"
              value={platformFilter}
              onChange={(e) => {
                setPlatformFilter(e.target.value);
                setTournament(null);
              }}
              className="w-full px-3 py-2 text-xs bg-[#11141B] border border-[#2D364A] text-[#F1F5F9] focus:outline-none focus:border-[#F5A623]"
            >
              <option value="ALL">All Platforms</option>
              {eligiblePlatforms.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="picker-progress" className="block text-xs text-[#94A3B8] mb-1.5">
              Logged Time
            </label>
            <select
              id="picker-progress"
              value={progressFilter}
              onChange={(e) => {
                setProgressFilter(e.target.value as ProgressFilter);
                setTournament(null);
              }}
              className="w-full px-3 py-2 text-xs bg-[#11141B] border border-[#2D364A] text-[#F1F5F9] focus:outline-none focus:border-[#F5A623]"
            >
              <option value="any">Any Progress</option>
              <option value="unstarted">Unstarted (0h)</option>
              <option value="under5h">Started (&lt; 5h)</option>
              <option value="over5h">Deep Progress (5h+)</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="picker-search" className="block text-xs text-[#94A3B8] mb-1.5">
              Narrow by Keyword
            </label>
            <input
              id="picker-search"
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setTournament(null);
              }}
              placeholder="Filter titles or notes..."
              className="w-full px-3 py-2 text-xs bg-[#11141B] border border-[#2D364A] text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#F5A623]"
            />
          </div>
        </div>
      </section>

      {/* Main Decision Workspace + Side Shortlist Column */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Main Area (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {subMode === 'tournament' ? (
            <section aria-labelledby="tournament-heading" className="console-panel p-5 sm:p-6">
              {!tournament ? (
                /* Tournament Setup */
                <div className="space-y-6">
                  <div>
                    <h2 id="tournament-heading" className="text-xl font-bold text-[#F1F5F9]">
                      Head-to-Head Elimination Bracket
                    </h2>
                    <p className="mt-1 text-sm text-[#94A3B8]">
                      Pit games from your filtered pool against each other 1-on-1 until a single champion remains. Use mouse clicks or arrow keys (<span className="font-mono text-[#F1F5F9]">←</span> / <span className="font-mono text-[#F1F5F9]">→</span>, <span className="font-mono text-[#F1F5F9]">Z</span> to undo).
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
                          typeof size === 'number' && filteredCandidates.length < 2;
                        const active = bracketSize === size;
                        return (
                          <button
                            key={String(size)}
                            type="button"
                            disabled={disabled}
                            onClick={() => setBracketSize(size)}
                            className={`px-4 py-2 text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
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
                      {Math.max(
                        0,
                        (bracketSize === 'all'
                          ? filteredCandidates.length
                          : Math.min(filteredCandidates.length, bracketSize)) - 1
                      )}{' '}
                      quick matchups
                    </div>
                    <button
                      type="button"
                      disabled={filteredCandidates.length < 2}
                      onClick={handleStartTournament}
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
                  {/* Matchup Progress Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 id="tournament-heading" className="text-lg font-bold text-[#F5A623]">
                        {progress.currentRoundLabel}
                      </h2>
                      <p className="text-xs text-[#94A3B8] font-mono tabular-nums">
                        Match {progress.completedVotes + 1} of {progress.totalVotesNeeded} ({progress.percent}% complete)
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={tournament.history.length === 0}
                        onClick={handleUndo}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#F1F5F9] bg-[#141822] border border-[#2D364A] hover:border-[#3E4B66] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Undo (Z)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTournament(null)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#94A3B8] bg-[#141822] border border-[#2D364A] hover:text-[#F1F5F9] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>

                  <div className="h-2 w-full bg-[#11141B] border border-[#2D364A]">
                    <div
                      className="h-full bg-[#F5A623] transition-transform origin-left"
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
                              <span className={`font-semibold ${theme.text}`}>
                                {game.primaryStatus}
                              </span>
                              <span className="font-mono text-[#64748B]">
                                Key {keyHint}
                              </span>
                            </div>

                            <h3 className="mt-2.5 text-xl font-bold text-[#F1F5F9] leading-snug">
                              {game.title}
                            </h3>

                            <div className="mt-2 text-xs text-[#94A3B8]">
                              <span>{game.platform}</span>
                              <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                              <span className="font-mono tabular-nums text-[#F1F5F9]">
                                {game.effectivePlaytimeSeconds > 0
                                  ? `${formatDuration(game.effectivePlaytimeSeconds)} played`
                                  : 'Unstarted'}
                              </span>
                            </div>

                            <div className="mt-1.5 font-mono text-[11px] text-[#64748B] tabular-nums">
                              Added {game.addedAt.slice(0, 10) || '—'} ({formatDaysAgo(game.backlogAgeDays)} ago)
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
                              onClick={() => handleVote(side)}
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
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#F5A623]">
                      <Trophy className="w-4 h-4" aria-hidden="true" />
                      <span>Tournament Champion ({tournament.entrants.length} Entrants)</span>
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
                      <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
                      <span>{tournament.champion.platform}</span>
                      <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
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
                        onClick={() => toggleShortlist(tournament.champion!.id)}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#11141B] bg-[#F5A623] hover:bg-[#FBBF49] cursor-pointer"
                      >
                        <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {prefs.shortlistedIds.includes(tournament.champion.id)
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
                        onClick={handleStartTournament}
                        className="px-4 py-2 text-xs font-medium text-[#94A3B8] bg-[#1A1F2B] border border-[#2D364A] hover:text-[#F1F5F9] cursor-pointer"
                      >
                        New Bracket
                      </button>
                    </div>
                  </div>

                  {/* Path to Victory */}
                  <div>
                    <h3 className="text-sm font-bold text-[#F1F5F9] mb-3">
                      Path to Victory
                    </h3>
                    <div className="divide-y divide-[#2D364A] bg-[#141822] border border-[#2D364A]">
                      {tournament.championPath.map((step, idx) => (
                        <div
                          key={`${step.roundLabel}-${idx}`}
                          className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <span className="font-mono text-[#F5A623]">{step.roundLabel}</span>
                          <span className="text-[#94A3B8]">
                            Defeated{' '}
                            <strong className="text-[#F1F5F9]">{step.defeated.title}</strong>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </section>
          ) : (
            /* Weighted Random Picker */
            <section aria-labelledby="randomizer-heading" className="console-panel p-5 sm:p-6 space-y-6">
              <div>
                <h2 id="randomizer-heading" className="text-xl font-bold text-[#F1F5F9]">
                  Weighted Random Selector
                </h2>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Adjust weights below to bias selection odds transparently toward paused games, older backlog entries, or games with more hours already invested.
                </p>
              </div>

              {/* Weight Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-[#141822] border border-[#2D364A]">
                <div>
                  <div className="flex items-baseline justify-between text-xs mb-1.5">
                    <label htmlFor="weight-paused" className="text-[#F1F5F9] font-medium">
                      Paused Priority
                    </label>
                    <span className="font-mono text-[#F5A623] tabular-nums">
                      {prefs.weights.pausedBoost.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    id="weight-paused"
                    type="range"
                    min="1"
                    max="4"
                    step="0.5"
                    value={prefs.weights.pausedBoost}
                    onChange={(e) =>
                      onUpdatePrefs((prev) => ({
                        ...prev,
                        weights: { ...prev.weights, pausedBoost: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#F5A623]"
                  />
                  <div className="mt-1 text-[11px] text-[#64748B]">
                    Higher favors resuming paused games
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between text-xs mb-1.5">
                    <label htmlFor="weight-age-bias" className="text-[#F1F5F9] font-medium">
                      Backlog Age Bias
                    </label>
                    <span className="font-mono text-[#F5A623] tabular-nums">
                      {prefs.weights.ageBias === 'neutral'
                        ? 'Off'
                        : `${prefs.weights.ageStrength.toFixed(1)}x`}
                    </span>
                  </div>
                  <select
                    id="weight-age-bias"
                    value={prefs.weights.ageBias}
                    onChange={(e) =>
                      onUpdatePrefs((prev) => ({
                        ...prev,
                        weights: { ...prev.weights, ageBias: e.target.value as AgeBias },
                      }))
                    }
                    className="w-full px-2.5 py-1 text-xs bg-[#11141B] border border-[#2D364A] text-[#F1F5F9] mb-1.5"
                  >
                    <option value="older">Favor Oldest Backlog</option>
                    <option value="neutral">Neutral (Equal Age)</option>
                    <option value="newer">Favor Recently Added</option>
                  </select>
                  {prefs.weights.ageBias !== 'neutral' && (
                    <input
                      aria-label="Age bias strength"
                      type="range"
                      min="1"
                      max="3"
                      step="0.5"
                      value={prefs.weights.ageStrength}
                      onChange={(e) =>
                        onUpdatePrefs((prev) => ({
                          ...prev,
                          weights: { ...prev.weights, ageStrength: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#F5A623]"
                    />
                  )}
                </div>

                <div>
                  <div className="flex items-baseline justify-between text-xs mb-1.5">
                    <label htmlFor="weight-sunk" className="text-[#F1F5F9] font-medium">
                      Sunk-Time Boost
                    </label>
                    <span className="font-mono text-[#F5A623] tabular-nums">
                      {prefs.weights.sunkTimeBoost.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    id="weight-sunk"
                    type="range"
                    min="1"
                    max="3"
                    step="0.5"
                    value={prefs.weights.sunkTimeBoost}
                    onChange={(e) =>
                      onUpdatePrefs((prev) => ({
                        ...prev,
                        weights: { ...prev.weights, sunkTimeBoost: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#F5A623]"
                  />
                  <div className="mt-1 text-[11px] text-[#64748B]">
                    Higher favors games with more hours logged
                  </div>
                </div>
              </div>

              {/* Roll Action & Result Display */}
              <div className="console-scanband p-6 bg-[#141822] border border-[#2D364A] text-center space-y-4">
                {isRolling ? (
                  <div className="py-4">
                    <div className="text-xs text-[#F5A623] font-mono">Selecting Cartridge...</div>
                    <div className="mt-2 font-display text-2xl font-bold text-[#F1F5F9] truncate">
                      {rollingPreviewTitle}
                    </div>
                  </div>
                ) : pickedResult ? (
                  <div className="text-left space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[#F5A623]">
                        Selected Next Game
                      </span>
                      <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                        Roll odds: {pickedResult.probabilityPercent}% out of {weightedCandidates.length} games
                      </span>
                    </div>

                    <h3 className="text-2xl font-bold text-[#F1F5F9]">
                      {pickedResult.game.title}
                    </h3>

                    <div className="text-xs text-[#94A3B8]">
                      <span className={STATUS_COLORS[pickedResult.game.primaryStatus].text}>
                        {pickedResult.game.primaryStatus}
                      </span>
                      <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
                      <span>{pickedResult.game.platform}</span>
                      <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
                      <span className="font-mono tabular-nums text-[#F1F5F9]">
                        {pickedResult.game.effectivePlaytimeSeconds > 0
                          ? `${formatDuration(pickedResult.game.effectivePlaytimeSeconds)} played`
                          : 'Unstarted'}
                      </span>
                      <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
                      <span className="font-mono tabular-nums">
                        Added {formatDaysAgo(pickedResult.game.backlogAgeDays)} ago
                      </span>
                    </div>

                    {pickedResult.game.generalNotes && (
                      <p className="pt-3 border-t border-[#2D364A] text-xs text-[#CBD5E1] whitespace-pre-wrap">
                        {pickedResult.game.generalNotes}
                      </p>
                    )}

                    <div className="pt-2 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => runWeightedRoll()}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#11141B] bg-[#F5A623] hover:bg-[#FBBF49] cursor-pointer"
                      >
                        <Dices className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Roll Again</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleExcludeAndReroll}
                        className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-rose-300 bg-[#1A1F2B] border border-rose-500/40 hover:border-rose-400 cursor-pointer"
                      >
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Exclude &amp; Reroll</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleShortlist(pickedResult.game.id)}
                        className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#F1F5F9] bg-[#1A1F2B] border border-[#2D364A] hover:border-[#F5A623]/60 cursor-pointer"
                      >
                        <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {prefs.shortlistedIds.includes(pickedResult.game.id)
                            ? 'Pinned in Shortlist'
                            : 'Pin to Shortlist'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onSelectGame(pickedResult.game)}
                        className="px-3.5 py-2 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
                      >
                        Inspect
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="py-3 space-y-3">
                    <p className="text-sm text-[#94A3B8]">
                      {weightedCandidates.length > 0
                        ? `Ready to roll across ${weightedCandidates.length} weighted candidates.`
                        : 'No eligible games match your current filters.'}
                    </p>
                    <button
                      type="button"
                      disabled={weightedCandidates.length === 0}
                      onClick={() => runWeightedRoll()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#11141B] bg-[#F5A623] hover:bg-[#FBBF49] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Dices className="w-4 h-4" aria-hidden="true" />
                      <span>Pick Random Game</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Top Weighted Odds Preview */}
              {weightedCandidates.length > 0 && (
                <div>
                  <div className="flex items-baseline justify-between mb-2.5">
                    <h3 className="text-xs font-bold text-[#94A3B8]">
                      Highest-Odds Candidates (Top 10 of {weightedCandidates.length})
                    </h3>
                    <span className="font-mono text-[11px] text-[#64748B]">
                      Updated live as sliders move
                    </span>
                  </div>
                  <div className="divide-y divide-[#2D364A]/70 bg-[#141822] border border-[#2D364A]">
                    {weightedCandidates.slice(0, 10).map((item) => (
                      <div
                        key={item.game.id}
                        className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectGame(item.game)}
                          className="text-left min-w-0 flex-1 hover:text-[#F5A623] transition-colors cursor-pointer"
                        >
                          <div className="font-medium text-[#F1F5F9] truncate">
                            {item.game.title}
                          </div>
                          <div className="text-[11px] text-[#94A3B8]">
                            <span className={STATUS_COLORS[item.game.primaryStatus].text}>
                              {item.game.primaryStatus}
                            </span>
                            <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                            <span>{item.game.platform}</span>
                            {item.game.effectivePlaytimeSeconds > 0 && (
                              <>
                                <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                                <span className="font-mono tabular-nums">
                                  {formatDuration(item.game.effectivePlaytimeSeconds, true)}
                                </span>
                              </>
                            )}
                          </div>
                        </button>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono font-semibold text-[#F5A623] tabular-nums">
                            {item.probabilityPercent}%
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleExclude(item.game.id)}
                            aria-label={`Exclude ${item.game.title}`}
                            className="p-1 text-[#64748B] hover:text-rose-400 cursor-pointer"
                          >
                            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Side Column (4 cols): Shortlist, Recent Winners, Exclusions */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Pinned Shortlist */}
          <section className="console-panel p-5">
            <div className="flex items-baseline justify-between mb-3">
              <h2 className="text-base font-bold text-[#F1F5F9]">Shortlist</h2>
              <span className="font-mono text-xs text-[#F5A623] tabular-nums">
                {shortlistedGames.length} pinned
              </span>
            </div>

            {shortlistedGames.length === 0 ? (
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Pin tournament champions or randomizer hits here to keep a focused play-next queue saved in your browser.
              </p>
            ) : (
              <div className="divide-y divide-[#2D364A]/70">
                {shortlistedGames.map((g) => (
                  <div key={g.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => onSelectGame(g)}
                      className="text-left min-w-0 flex-1 hover:text-[#F5A623] cursor-pointer"
                    >
                      <div className="font-medium text-[#F1F5F9] truncate">{g.title}</div>
                      <div className="text-[11px] text-[#94A3B8]">
                        {g.primaryStatus} · {g.platform}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleShortlist(g.id)}
                      aria-label={`Remove ${g.title} from shortlist`}
                      className="p-1 text-[#64748B] hover:text-rose-400 shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recent Tournament Champions */}
          {prefs.tournamentHistory.length > 0 && (
            <section className="console-panel p-5">
              <h2 className="text-base font-bold text-[#F1F5F9] mb-3">
                Recent Tournament Winners
              </h2>
              <div className="divide-y divide-[#2D364A]/70">
                {prefs.tournamentHistory.slice(0, 5).map((entry) => (
                  <div key={entry.id} className="py-2 text-xs">
                    <div className="font-medium text-[#F5A623]">{entry.winnerTitle}</div>
                    <div className="text-[11px] text-[#94A3B8] font-mono tabular-nums mt-0.5">
                      {entry.entrantCount} games · {entry.date.slice(0, 10)}
                      {entry.runnerUpTitle && ` · def. ${entry.runnerUpTitle}`}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Exclusions Manager */}
          <section className="console-panel p-5">
            <div className="flex items-baseline justify-between mb-3">
              <h2 className="text-base font-bold text-[#F1F5F9]">Excluded from Picker</h2>
              {excludedGames.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePrefs((prev) => ({ ...prev, excludedIds: [] }))
                  }
                  className="text-xs text-[#F5A623] hover:text-[#FBBF49] cursor-pointer"
                >
                  Restore All
                </button>
              )}
            </div>

            {excludedGames.length === 0 ? (
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Hide unreleased games (like GTA VI) or titles you are not in the mood for without editing your HLTB CSV.
              </p>
            ) : (
              <div className="divide-y divide-[#2D364A]/70 max-h-56 overflow-y-auto">
                {excludedGames.map((g) => (
                  <div key={g.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#94A3B8] truncate">{g.title}</span>
                    <button
                      type="button"
                      onClick={() => toggleExclude(g.id)}
                      aria-label={`Restore ${g.title} to picker`}
                      className="text-[11px] text-[#F5A623] hover:text-[#FBBF49] shrink-0 cursor-pointer"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
