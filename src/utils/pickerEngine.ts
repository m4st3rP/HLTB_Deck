import {
  GameEntry,
  PickerFilterConfig,
  PickerWeightConfig,
  TournamentMatchup,
  TournamentState,
  WeightedCandidate,
} from '../types/hltb';

export function getEligibleDecisionGames(games: GameEntry[]): GameEntry[] {
  return games.filter((g) => g.primaryStatus === 'Backlog' || g.primaryStatus === 'Paused');
}

export function filterPickerCandidates(
  games: GameEntry[],
  filter: PickerFilterConfig
): GameEntry[] {
  const excludedSet = new Set(filter.excludedIds);
  const q = filter.searchQuery.trim().toLowerCase();

  return getEligibleDecisionGames(games).filter((g) => {
    if (excludedSet.has(g.id)) return false;
    if (filter.poolMode === 'backlog' && g.primaryStatus !== 'Backlog') return false;
    if (filter.poolMode === 'paused' && g.primaryStatus !== 'Paused') return false;
    if (filter.platform !== 'ALL' && g.platform !== filter.platform) return false;

    const hours = g.effectivePlaytimeSeconds / 3600;
    if (filter.progressFilter === 'unstarted' && g.effectivePlaytimeSeconds > 0) return false;
    if (filter.progressFilter === 'under5h' && (g.effectivePlaytimeSeconds <= 0 || hours >= 5)) {
      return false;
    }
    if (filter.progressFilter === 'over5h' && hours < 5) return false;

    if (q) {
      const hay = `${g.title} ${g.platform} ${g.storefront} ${g.generalNotes} ${g.reviewNotes}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });
}

export function computeWeightedCandidates(
  candidates: GameEntry[],
  weights: PickerWeightConfig
): WeightedCandidate[] {
  if (candidates.length === 0) return [];

  const maxAgeDays = Math.max(
    1,
    ...candidates.map((g) => g.backlogAgeDays ?? 0)
  );
  const maxPlaySeconds = Math.max(
    1,
    ...candidates.map((g) => g.effectivePlaytimeSeconds)
  );

  const scored = candidates.map((game) => {
    let score = 1.0;

    // 1. Paused priority boost
    if (game.primaryStatus === 'Paused') {
      score *= Math.max(1, weights.pausedBoost);
    }

    // 2. Backlog age bias
    if (weights.ageBias !== 'neutral' && game.backlogAgeDays !== null) {
      const normalizedAge = game.backlogAgeDays / maxAgeDays; // 0..1
      const factor =
        weights.ageBias === 'older'
          ? 1 + normalizedAge * (weights.ageStrength - 1)
          : 1 + (1 - normalizedAge) * (weights.ageStrength - 1);
      score *= Math.max(0.25, factor);
    }

    // 3. Sunk-time boost (helps finish games with significant hours invested)
    if (weights.sunkTimeBoost > 1 && game.effectivePlaytimeSeconds > 0) {
      const normalizedHours = game.effectivePlaytimeSeconds / maxPlaySeconds;
      score *= 1 + normalizedHours * (weights.sunkTimeBoost - 1);
    }

    return { game, weight: score };
  });

  const totalWeight = scored.reduce((sum, item) => sum + item.weight, 0);

  return scored
    .map((item) => ({
      game: item.game,
      weight: item.weight,
      probabilityPercent:
        totalWeight > 0 ? Math.round((item.weight / totalWeight) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.weight - a.weight);
}

export function pickWeightedCandidate(
  weighted: WeightedCandidate[],
  randomValue: number = Math.random()
): WeightedCandidate | null {
  if (weighted.length === 0) return null;
  const totalWeight = weighted.reduce((sum, item) => sum + item.weight, 0);
  if (totalWeight <= 0) return weighted[0];

  const clampedRand = Math.min(0.9999999, Math.max(0, randomValue));
  let threshold = clampedRand * totalWeight;

  for (const item of weighted) {
    threshold -= item.weight;
    if (threshold <= 0) {
      return item;
    }
  }

  return weighted[weighted.length - 1];
}

// ---------- Head-to-Head Elimination Tournament Engine ----------

export function getRoundLabel(roundIndex: number, totalRounds: number): string {
  const remainingFromEnd = totalRounds - roundIndex;
  if (remainingFromEnd === 1) return 'Final';
  if (remainingFromEnd === 2) return 'Semifinals';
  if (remainingFromEnd === 3) return 'Quarterfinals';
  const size = Math.pow(2, remainingFromEnd);
  return `Round of ${size}`;
}

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Resolves all byes in Round 0 so Round 1 always starts with an exact power-of-2
 * field (no entrant ever receives consecutive byes in later rounds).
 */
function buildFirstRoundMatchups(entrants: GameEntry[]): TournamentMatchup[] {
  const n = entrants.length;
  const lowerPow2 = Math.pow(2, Math.floor(Math.log2(n)));

  // Exact power of 2: standard pairwise Round 0 with zero byes
  if (n === lowerPow2) {
    return buildRoundMatchups(entrants, 0);
  }

  // Non-power of 2: `prelimMatches` pairs play in Round 0; remaining entrants receive a Round 0 bye.
  // Total advancing winners = prelimMatches + (n - 2 * prelimMatches) = lowerPow2 (exact power of 2).
  const prelimMatches = n - lowerPow2;
  const matchups: TournamentMatchup[] = [];
  let idx = 0;

  for (let m = 0; m < prelimMatches; m++) {
    const left = entrants[idx++];
    const right = entrants[idx++];
    matchups.push({
      id: `r0-m${matchups.length}`,
      roundIndex: 0,
      matchIndex: matchups.length,
      left,
      right,
      winner: null,
    });
  }

  while (idx < n) {
    const byeEntrant = entrants[idx++];
    matchups.push({
      id: `r0-m${matchups.length}`,
      roundIndex: 0,
      matchIndex: matchups.length,
      left: byeEntrant,
      right: null,
      winner: byeEntrant,
    });
  }

  return matchups;
}

function buildRoundMatchups(entrants: GameEntry[], roundIndex: number): TournamentMatchup[] {
  const matchups: TournamentMatchup[] = [];
  for (let i = 0; i < entrants.length; i += 2) {
    const left = entrants[i];
    const right = entrants[i + 1] ?? null;
    matchups.push({
      id: `r${roundIndex}-m${Math.floor(i / 2)}`,
      roundIndex,
      matchIndex: Math.floor(i / 2),
      left,
      right,
      winner: right === null ? left : null,
    });
  }
  return matchups;
}

function findNextPlayableMatch(
  rounds: TournamentMatchup[][],
  startRound: number
): { roundIndex: number; matchIndex: number } | null {
  for (let r = startRound; r < rounds.length; r++) {
    for (let m = 0; m < rounds[r].length; m++) {
      const match = rounds[r][m];
      if (match.right !== null && match.winner === null) {
        return { roundIndex: r, matchIndex: m };
      }
    }
  }
  return null;
}

function advanceRoundsIfNeeded(rounds: TournamentMatchup[][]): {
  rounds: TournamentMatchup[][];
  champion: GameEntry | null;
  runnerUp: GameEntry | null;
} {
  const nextRounds = rounds.map((r) => r.map((m) => ({ ...m })));

  while (true) {
    const lastRound = nextRounds[nextRounds.length - 1];
    const allResolved = lastRound.every((m) => m.winner !== null);
    if (!allResolved) {
      return { rounds: nextRounds, champion: null, runnerUp: null };
    }

    const winners = lastRound.map((m) => m.winner!).filter(Boolean);
    if (winners.length === 1) {
      const finalMatch = lastRound[0];
      const champion = finalMatch.winner!;
      const runnerUp =
        finalMatch.right === null
          ? null
          : finalMatch.left.id === champion.id
            ? finalMatch.right
            : finalMatch.left;
      return { rounds: nextRounds, champion, runnerUp };
    }

    const newRound = buildRoundMatchups(winners, nextRounds.length);
    nextRounds.push(newRound);
  }
}

function buildChampionPath(
  rounds: TournamentMatchup[][],
  champion: GameEntry | null
): Array<{ roundLabel: string; defeated: GameEntry }> {
  if (!champion) return [];
  const totalRounds = rounds.length;
  const path: Array<{ roundLabel: string; defeated: GameEntry }> = [];

  for (let r = 0; r < rounds.length; r++) {
    const match = rounds[r].find(
      (m) => m.winner?.id === champion.id && m.right !== null
    );
    if (match) {
      const opponent = match.left.id === champion.id ? match.right! : match.left;
      path.push({
        roundLabel: getRoundLabel(r, totalRounds),
        defeated: opponent,
      });
    }
  }

  return path;
}

export function createTournament(
  candidates: GameEntry[],
  requestedSize: number | 'all',
  rng: () => number = Math.random
): TournamentState {
  if (candidates.length < 2) {
    throw new Error('At least 2 eligible games are required to start a tournament.');
  }

  const shuffled = shuffleArray(candidates, rng);
  const count =
    requestedSize === 'all'
      ? shuffled.length
      : Math.min(shuffled.length, Math.max(2, requestedSize));

  const entrants = shuffled.slice(0, count);
  const firstRound = buildFirstRoundMatchups(entrants);
  const advanced = advanceRoundsIfNeeded([firstRound]);
  const next = findNextPlayableMatch(advanced.rounds, 0);

  return {
    id: `t-${Date.now()}-${Math.floor(rng() * 1_000_000)}`,
    status: advanced.champion ? 'champion' : 'active',
    bracketSize: entrants.length,
    entrants,
    rounds: advanced.rounds,
    currentRoundIndex: next?.roundIndex ?? 0,
    currentMatchIndex: next?.matchIndex ?? 0,
    history: [],
    champion: advanced.champion,
    runnerUp: advanced.runnerUp,
    championPath: buildChampionPath(advanced.rounds, advanced.champion),
  };
}

export function getCurrentMatchup(state: TournamentState): TournamentMatchup | null {
  if (state.status !== 'active') return null;
  const round = state.rounds[state.currentRoundIndex];
  if (!round) return null;
  return round[state.currentMatchIndex] ?? null;
}

export function getTournamentProgress(state: TournamentState): {
  completedVotes: number;
  totalVotesNeeded: number;
  percent: number;
  currentRoundLabel: string;
} {
  // In a single-elimination bracket with N entrants, exactly N - 1 human votes decide the winner!
  const totalVotesNeeded = Math.max(1, state.entrants.length - 1);
  const completedVotes = state.history.length;
  const percent = Math.min(100, Math.round((completedVotes / totalVotesNeeded) * 100));
  const totalEstimatedRounds = Math.max(1, Math.ceil(Math.log2(state.entrants.length)));
  const currentRoundLabel =
    state.status === 'champion'
      ? 'Champion Crowned'
      : getRoundLabel(state.currentRoundIndex, totalEstimatedRounds);

  return {
    completedVotes,
    totalVotesNeeded,
    percent,
    currentRoundLabel,
  };
}

export function voteTournamentMatchup(
  state: TournamentState,
  side: 'left' | 'right'
): TournamentState {
  const current = getCurrentMatchup(state);
  if (!current || !current.right) return state;

  const winner = side === 'left' ? current.left : current.right;

  const updatedRounds = state.rounds.map((round, rIdx) =>
    rIdx !== state.currentRoundIndex
      ? round.map((m) => ({ ...m }))
      : round.map((m, mIdx) =>
          mIdx === state.currentMatchIndex ? { ...m, winner } : { ...m }
        )
  );

  const advanced = advanceRoundsIfNeeded(updatedRounds);
  const next = findNextPlayableMatch(advanced.rounds, 0);
  const history = [
    ...state.history,
    {
      roundIndex: state.currentRoundIndex,
      matchIndex: state.currentMatchIndex,
      winnerId: winner.id,
    },
  ];

  return {
    ...state,
    status: advanced.champion ? 'champion' : 'active',
    rounds: advanced.rounds,
    currentRoundIndex: next?.roundIndex ?? advanced.rounds.length - 1,
    currentMatchIndex: next?.matchIndex ?? 0,
    history,
    champion: advanced.champion,
    runnerUp: advanced.runnerUp,
    championPath: buildChampionPath(advanced.rounds, advanced.champion),
  };
}

export function undoTournamentVote(state: TournamentState): TournamentState {
  if (state.history.length === 0) return state;

  const remainingHistory = state.history.slice(0, -1);
  // Deterministically replay remaining history from entrants with Round-0 bye structure
  const firstRound = buildFirstRoundMatchups(state.entrants);
  const advanced = advanceRoundsIfNeeded([firstRound]);
  const initialPos = findNextPlayableMatch(advanced.rounds, 0);

  let rebuilt: TournamentState = {
    id: state.id,
    status: advanced.champion ? 'champion' : 'active',
    bracketSize: state.entrants.length,
    entrants: state.entrants,
    rounds: advanced.rounds,
    currentRoundIndex: initialPos?.roundIndex ?? 0,
    currentMatchIndex: initialPos?.matchIndex ?? 0,
    history: [],
    champion: advanced.champion,
    runnerUp: advanced.runnerUp,
    championPath: buildChampionPath(advanced.rounds, advanced.champion),
  };

  for (const vote of remainingHistory) {
    const cur = getCurrentMatchup(rebuilt);
    if (!cur || !cur.right) break;
    const side: 'left' | 'right' = cur.left.id === vote.winnerId ? 'left' : 'right';
    rebuilt = voteTournamentMatchup(rebuilt, side);
  }

  return rebuilt;
}
