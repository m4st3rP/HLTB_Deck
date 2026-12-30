import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dices, Swords } from 'lucide-react';
import {
  GameEntry,
  PickerPreferences,
  PickerWeightConfig,
  PoolMode,
  ProgressFilter,
  TournamentHistoryEntry,
  TournamentState,
  WeightedCandidate,
} from '../types/hltb';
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
import { BracketSizeChoice, TournamentPanel } from './picker/TournamentPanel';
import { RandomizerPanel } from './picker/RandomizerPanel';
import { PickerSidebar } from './picker/PickerSidebar';

interface NextGameViewProps {
  games: GameEntry[];
  prefs: PickerPreferences;
  isOverlayOpen: boolean;
  initialPoolMode: PoolMode | null;
  onClearInitialPool: () => void;
  onUpdatePrefs: (updater: (prev: PickerPreferences) => PickerPreferences) => void;
  onToggleShortlist: (gameId: string) => void;
  onToggleExclude: (gameId: string) => void;
  onSelectGame: (game: GameEntry) => void;
}

type PickerSubMode = 'tournament' | 'randomizer';

export function NextGameView({
  games,
  prefs,
  isOverlayOpen,
  initialPoolMode,
  onClearInitialPool,
  onUpdatePrefs,
  onToggleShortlist,
  onToggleExclude,
  onSelectGame,
}: NextGameViewProps) {
  const [subMode, setSubMode] = useState<PickerSubMode>('tournament');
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

  const poolMode = prefs.poolMode;

  const cancelRoll = useCallback(() => {
    if (rollTimerRef.current !== null) {
      window.clearInterval(rollTimerRef.current);
      rollTimerRef.current = null;
    }
    setIsRolling(false);
    setRollingPreviewTitle(null);
  }, []);

  // Sync deep-link poolMode into single source of truth (prefs.poolMode)
  useEffect(() => {
    if (!initialPoolMode) return;
    onUpdatePrefs((prev) => ({ ...prev, poolMode: initialPoolMode }));
    onClearInitialPool();
  }, [initialPoolMode, onUpdatePrefs, onClearInitialPool]);

  // Reset transient tournament/randomizer state whenever library or pool filters change
  useEffect(() => {
    cancelRoll();
    setTournament(null);
    setTournamentError(null);
    setPickedResult(null);
  }, [games, poolMode, platformFilter, progressFilter, searchQuery, cancelRoll]);

  // Clear pickedResult if the user excludes it from the drawer or sidebar
  useEffect(() => {
    if (pickedResult && prefs.excludedIds.includes(pickedResult.game.id)) {
      setPickedResult(null);
    }
  }, [prefs.excludedIds, pickedResult]);

  // Cleanup interval on unmount
  useEffect(() => cancelRoll, [cancelRoll]);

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

  // Keep effective bracket size valid when candidate count shrinks below numeric choice
  const effectiveBracketSize: BracketSizeChoice =
    typeof bracketSize === 'number' && filteredCandidates.length < bracketSize
      ? 'all'
      : bracketSize;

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

  const recordChampion = useCallback(
    (nextState: TournamentState) => {
      if (nextState.status !== 'champion' || !nextState.champion) return;
      const entry: TournamentHistoryEntry = {
        id: nextState.id,
        date: new Date().toISOString(),
        winnerId: nextState.champion.id,
        winnerTitle: nextState.champion.title,
        runnerUpTitle: nextState.runnerUp?.title ?? null,
        poolMode,
        entrantCount: nextState.entrants.length,
      };
      onUpdatePrefs((prev) => {
        const withoutSameTournament = prev.tournamentHistory.filter((item) => item.id !== entry.id);
        return {
          ...prev,
          tournamentHistory: [entry, ...withoutSameTournament].slice(0, 8),
        };
      });
    },
    [onUpdatePrefs, poolMode]
  );

  const handleStartTournament = useCallback(() => {
    setTournamentError(null);
    if (filteredCandidates.length < 2) {
      setTournamentError('Select filters with at least 2 eligible Backlog or Paused games.');
      return;
    }
    const created = createTournament(filteredCandidates, effectiveBracketSize);
    setTournament(created);
  }, [filteredCandidates, effectiveBracketSize]);

  const handleVote = useCallback(
    (side: 'left' | 'right') => {
      if (!tournament || tournament.status !== 'active') return;
      const next = voteTournamentMatchup(tournament, side);
      setTournament(next);
      if (next.status === 'champion' && next.champion) {
        recordChampion(next);
      }
    },
    [tournament, recordChampion]
  );

  const handleUndo = useCallback(() => {
    setTournament((prev) => (prev ? undoTournamentVote(prev) : prev));
  }, []);

  // Keyboard shortcuts for active tournament matchups (ArrowLeft/1, ArrowRight/2, Z to undo)
  useEffect(() => {
    if (isOverlayOpen || subMode !== 'tournament' || !tournament) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.key === 'z' || e.key === 'Z') && tournament.history.length > 0) {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (tournament.status !== 'active') return;

      if (e.key === 'ArrowLeft' || e.key === '1') {
        e.preventDefault();
        handleVote('left');
      } else if (e.key === 'ArrowRight' || e.key === '2') {
        e.preventDefault();
        handleVote('right');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOverlayOpen, subMode, tournament, handleVote, handleUndo]);

  const runWeightedRoll = useCallback(
    (overrideList?: WeightedCandidate[]) => {
      const list = overrideList ?? weightedCandidates;
      if (list.length === 0) return;

      cancelRoll();

      const winner = pickWeightedCandidate(list);
      if (!winner) return;

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (prefersReducedMotion || list.length === 1) {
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
          cancelRoll();
          setPickedResult(winner);
        }
      }, 55);
    },
    [weightedCandidates, cancelRoll]
  );

  const handleExcludeAndReroll = useCallback(() => {
    if (!pickedResult) return;
    const excludeId = pickedResult.game.id;
    onToggleExclude(excludeId);
    const remaining = filteredCandidates.filter((g) => g.id !== excludeId);
    const nextWeighted = computeWeightedCandidates(remaining, prefs.weights);
    if (nextWeighted.length === 0) {
      cancelRoll();
      setPickedResult(null);
    } else {
      runWeightedRoll(nextWeighted);
    }
  }, [pickedResult, onToggleExclude, filteredCandidates, prefs.weights, cancelRoll, runWeightedRoll]);

  const handlePoolModeChange = useCallback(
    (mode: PoolMode) => {
      onUpdatePrefs((prev) => ({ ...prev, poolMode: mode }));
    },
    [onUpdatePrefs]
  );

  const handleUpdateWeights = useCallback(
    (updater: (prev: PickerWeightConfig) => PickerWeightConfig) => {
      onUpdatePrefs((prev) => ({
        ...prev,
        weights: updater(prev.weights),
      }));
    },
    [onUpdatePrefs]
  );

  const handleRestoreAllExcluded = useCallback(() => {
    onUpdatePrefs((prev) => ({ ...prev, excludedIds: [] }));
  }, [onUpdatePrefs]);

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
            {excludedGames.length > 0 && (
              <>
                <span aria-hidden="true" className="mx-2 text-[#475569]">
                  ·
                </span>
                <span className="font-mono tabular-nums">{excludedGames.length} excluded</span>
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
            id="picker-tab-tournament"
            type="button"
            role="tab"
            aria-selected={subMode === 'tournament'}
            aria-controls="picker-panel-tournament"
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
            id="picker-tab-randomizer"
            type="button"
            role="tab"
            aria-selected={subMode === 'randomizer'}
            aria-controls="picker-panel-randomizer"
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
              onChange={(e) => setPlatformFilter(e.target.value)}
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
              onChange={(e) => setProgressFilter(e.target.value as ProgressFilter)}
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
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter titles, storefronts, or notes..."
              className="w-full px-3 py-2 text-xs bg-[#11141B] border border-[#2D364A] text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#F5A623]"
            />
          </div>
        </div>
      </section>

      {/* Main Decision Workspace + Side Shortlist Column */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {subMode === 'tournament' ? (
            <TournamentPanel
              tournament={tournament}
              filteredCandidates={filteredCandidates}
              bracketSize={effectiveBracketSize}
              tournamentError={tournamentError}
              currentMatchup={currentMatchup}
              progress={progress}
              shortlistedIds={prefs.shortlistedIds}
              onBracketSizeChange={setBracketSize}
              onStartTournament={handleStartTournament}
              onVote={handleVote}
              onUndo={handleUndo}
              onResetTournament={() => setTournament(null)}
              onToggleShortlist={onToggleShortlist}
              onSelectGame={onSelectGame}
            />
          ) : (
            <RandomizerPanel
              weights={prefs.weights}
              weightedCandidates={weightedCandidates}
              isRolling={isRolling}
              rollingPreviewTitle={rollingPreviewTitle}
              pickedResult={pickedResult}
              shortlistedIds={prefs.shortlistedIds}
              onUpdateWeights={handleUpdateWeights}
              onRoll={() => runWeightedRoll()}
              onExcludeAndReroll={handleExcludeAndReroll}
              onToggleShortlist={onToggleShortlist}
              onToggleExclude={onToggleExclude}
              onSelectGame={onSelectGame}
            />
          )}
        </div>

        <PickerSidebar
          shortlistedGames={shortlistedGames}
          tournamentHistory={prefs.tournamentHistory}
          excludedGames={excludedGames}
          onSelectGame={onSelectGame}
          onToggleShortlist={onToggleShortlist}
          onToggleExclude={onToggleExclude}
          onRestoreAllExcluded={handleRestoreAllExcluded}
        />
      </div>
    </div>
  );
}
