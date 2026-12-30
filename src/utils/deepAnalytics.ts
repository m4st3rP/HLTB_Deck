import {
  AddedYearCohort,
  CalendarHeatmapDay,
  CompletionMilestoneItem,
  ConcurrencyBucket,
  CumulativeGrowthPoint,
  DayOfWeekItem,
  DeepAnalytics,
  GameEntry,
  MultitaskingSummary,
  NoteKeywordItem,
  NotesMiningSummary,
  PartialDate,
  PlaystyleRatingItem,
  QualityTimeTier,
  ScatterGamePoint,
  SocialSpeedrunSummary,
  StatusScoreComparisonBucket,
  YearlyHighlightsItem,
} from '../types/hltb';

const MS_PER_DAY = 86_400_000;

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'that',
  'this',
  'with',
  'from',
  'have',
  'was',
  'were',
  'are',
  'not',
  'but',
  'had',
  'has',
  'its',
  'it',
  'you',
  'your',
  'all',
  'can',
  'out',
  'just',
  'more',
  'some',
  'into',
  'about',
  'than',
  'then',
  'when',
  'what',
  'which',
  'there',
  'their',
  'they',
  'them',
  'very',
  'really',
  'much',
  'too',
  'got',
  'get',
  'only',
  'still',
  'even',
  'also',
  'after',
  'before',
  'first',
  'last',
  'time',
  'game',
  'games',
  'play',
  'played',
  'playing',
  'hours',
  'hour',
  'mins',
  'min',
  'extra',
  'note',
  'notes',
  'steam',
  'http',
  'https',
  'www',
  'com',
  'will',
  'would',
  'could',
  'should',
  'been',
  'being',
  'over',
  'through',
  'most',
  'like',
  'good',
  'did',
  'didn',
  'dont',
  'does',
  'one',
  'two',
  'three',
  'part',
  'way',
  'back',
  'now',
  'here',
  'well',
  'because',
  'while',
  'where',
  'other',
  'many',
  'each',
  'own',
  'same',
  'make',
  'made',
  'pretty',
  'quite',
  'bit',
  'lot',
]);

function fullDateToMs(d: PartialDate): number | null {
  if (d.precision !== 'full' || !d.year || !d.month || !d.day) return null;
  return Date.UTC(d.year, d.month - 1, d.day);
}

function avgScore(list: GameEntry[]): number | null {
  const rated = list.filter((g) => g.reviewScore !== null);
  if (rated.length === 0) return null;
  const total = rated.reduce((s, g) => s + (g.reviewScore ?? 0), 0);
  return Math.round((total / rated.length) * 10) / 10;
}

function medianOf(sorted: number[]): number | null {
  if (sorted.length === 0) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function extractTopKeywords(
  texts: string[],
  source: 'retired' | 'general',
  limit = 14
): NoteKeywordItem[] {
  const counts = new Map<string, number>();
  for (const raw of texts) {
    if (!raw) continue;
    const seenInDoc = new Set<string>();
    const tokens = raw
      .toLowerCase()
      .replace(/https?:\/\/\S+/g, ' ')
      .split(/[^a-z0-9+%-]+/);

    for (const token of tokens) {
      const cleaned = token.replace(/^[-+%]+|[-+%]+$/g, '');
      if (cleaned.length < 3) continue;
      if (/^\d+[a-z]?$/.test(cleaned)) continue; // Ignore bare numbers / 12h / 2025
      if (STOPWORDS.has(cleaned)) continue;
      if (seenInDoc.has(cleaned)) continue;
      seenInDoc.add(cleaned);
      counts.set(cleaned, (counts.get(cleaned) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0].localeCompare(b[0])))
    .slice(0, limit)
    .map(([word, count]) => ({ word, count, source }));
}

export function computeDeepAnalytics(games: GameEntry[]): DeepAnalytics {
  const totalSecondsAll = games.reduce((s, g) => s + g.effectivePlaytimeSeconds, 0);

  // 1. Playtime vs. Review Score Scatter Plot (thresholds: 15h length, 70 score)
  const scatterPoints: ScatterGamePoint[] = [];
  const quadrantCounts = {
    shortGems: 0,
    masterpieceEpics: 0,
    quickBounces: 0,
    sunkCosts: 0,
  };

  for (const g of games) {
    if (g.reviewScore === null || g.effectivePlaytimeSeconds <= 0) continue;
    const hours = Math.round((g.effectivePlaytimeSeconds / 3600) * 10) / 10;
    const score = g.reviewScore;
    let quadrant: ScatterGamePoint['quadrant'];
    if (score >= 70 && hours < 15) {
      quadrant = 'short-gem';
      quadrantCounts.shortGems += 1;
    } else if (score >= 70 && hours >= 15) {
      quadrant = 'masterpiece-epic';
      quadrantCounts.masterpieceEpics += 1;
    } else if (score < 70 && hours < 15) {
      quadrant = 'quick-bounce';
      quadrantCounts.quickBounces += 1;
    } else {
      quadrant = 'sunk-cost';
      quadrantCounts.sunkCosts += 1;
    }
    scatterPoints.push({ game: g, hours, score, quadrant });
  }

  // 2. Quality of Time Invested
  const tierDefs: Array<{
    id: string;
    label: string;
    rangeLabel: string;
    colorHex: string;
    match: (g: GameEntry) => boolean;
  }> = [
    {
      id: 'loved',
      label: 'Loved',
      rangeLabel: '80–100',
      colorHex: '#22C55E',
      match: (g) => g.reviewScore !== null && g.reviewScore >= 80,
    },
    {
      id: 'liked',
      label: 'Liked',
      rangeLabel: '60–79',
      colorHex: '#38BDF8',
      match: (g) => g.reviewScore !== null && g.reviewScore >= 60 && g.reviewScore < 80,
    },
    {
      id: 'mixed',
      label: 'Mixed',
      rangeLabel: '40–59',
      colorHex: '#F5A623',
      match: (g) => g.reviewScore !== null && g.reviewScore >= 40 && g.reviewScore < 60,
    },
    {
      id: 'disliked',
      label: 'Regrets',
      rangeLabel: '10–39',
      colorHex: '#F43F5E',
      match: (g) => g.reviewScore !== null && g.reviewScore < 40,
    },
    {
      id: 'unrated',
      label: 'Unrated',
      rangeLabel: 'No score',
      colorHex: '#475569',
      match: (g) => g.reviewScore === null,
    },
  ];

  const qualityTimeTiers: QualityTimeTier[] = tierDefs.map((def) => {
    const matched = games.filter((g) => g.effectivePlaytimeSeconds > 0 && def.match(g));
    const sec = matched.reduce((s, g) => s + g.effectivePlaytimeSeconds, 0);
    return {
      id: def.id,
      label: def.label,
      rangeLabel: def.rangeLabel,
      gameCount: matched.length,
      totalSeconds: sec,
      sharePercent:
        totalSecondsAll > 0 ? Math.round((sec / totalSecondsAll) * 1000) / 10 : 0,
      colorHex: def.colorHex,
    };
  });

  // 3. Completed vs. Retired Score Comparison + Playstyle Rating Matrix
  const completedRated = games.filter((g) => g.flags.completed && g.reviewScore !== null);
  const retiredRated = games.filter(
    (g) => g.primaryStatus === 'Retired' && g.reviewScore !== null
  );

  const inScoreBucket = (scoreVal: number, bucket: number) => {
    if (bucket === 10) return scoreVal >= 1 && scoreVal <= 15;
    if (bucket === 100) return scoreVal >= 96 && scoreVal <= 100;
    return scoreVal >= bucket - 4 && scoreVal <= bucket + 5;
  };

  const scoreBuckets: StatusScoreComparisonBucket[] = [
    10, 20, 30, 40, 50, 60, 70, 80, 90, 100,
  ].map((score) => ({
    score,
    label: `${score}`,
    completedCount: completedRated.filter((g) => inScoreBucket(g.reviewScore ?? 0, score)).length,
    retiredCount: retiredRated.filter((g) => inScoreBucket(g.reviewScore ?? 0, score)).length,
  }));

  const playstyleGroups = new Map<string, GameEntry[]>();
  const addPlaystyleGroup = (label: string, g: GameEntry) => {
    const list = playstyleGroups.get(label) ?? [];
    list.push(g);
    playstyleGroups.set(label, list);
  };

  for (const g of games.filter((entry) => entry.flags.completed)) {
    if (g.completionistSeconds > 0) {
      addPlaystyleGroup('Completionist', g);
    } else if (g.mainPlusSidesSeconds > 0) {
      addPlaystyleGroup('Main + Sides', g);
    } else if (g.mainStorySeconds > 0) {
      addPlaystyleGroup('Main Story', g);
    } else if (g.multiPlayerSeconds > 0 || g.coOpSeconds > 0) {
      addPlaystyleGroup('Multi-Player / Co-Op', g);
    } else {
      addPlaystyleGroup('General Progress', g);
    }
  }

  const playstyleRatings: PlaystyleRatingItem[] = Array.from(playstyleGroups.entries())
    .map(([label, list]) => ({
      label,
      count: list.length,
      ratedCount: list.filter((g) => g.reviewScore !== null).length,
      averageRating: avgScore(list),
      totalSeconds: list.reduce((s, g) => s + g.effectivePlaytimeSeconds, 0),
    }))
    .sort((a, b) => (b.averageRating ?? -1) - (a.averageRating ?? -1));

  // 4. Cumulative Lifetime Growth Curve + Completion Milestones
  const datedCompleted = games
    .filter((g) => g.flags.completed && g.completionDate.year !== null)
    .sort((a, b) => {
      if (a.completionDate.sortKey !== b.completionDate.sortKey) {
        return a.completionDate.sortKey - b.completionDate.sortKey;
      }
      return a.rowIndex - b.rowIndex;
    });

  const milestoneTargets = [1, 10, 25, 50, 100, 150, 200, 250, 300, 400, 500, 750, 1000];
  const milestones: CompletionMilestoneItem[] = [];
  const milestonesByYear = new Map<number, number[]>();

  for (const n of milestoneTargets) {
    if (n <= datedCompleted.length) {
      const g = datedCompleted[n - 1];
      const y = g.completionDate.year!;
      milestones.push({
        milestoneNumber: n,
        game: g,
        dateLabel: g.completionDate.raw || String(y),
      });
      const arr = milestonesByYear.get(y) ?? [];
      arr.push(n);
      milestonesByYear.set(y, arr);
    }
  }

  const growthByYear = new Map<number, { count: number; seconds: number }>();
  for (const g of datedCompleted) {
    const y = g.completionDate.year!;
    const cur = growthByYear.get(y) ?? { count: 0, seconds: 0 };
    cur.count += 1;
    cur.seconds += g.effectivePlaytimeSeconds;
    growthByYear.set(y, cur);
  }

  const sortedGrowthYears = Array.from(growthByYear.keys()).sort((a, b) => a - b);
  let cumGames = 0;
  let cumSeconds = 0;
  const cumulativeGrowth: CumulativeGrowthPoint[] = sortedGrowthYears.map((year) => {
    const cur = growthByYear.get(year)!;
    cumGames += cur.count;
    cumSeconds += cur.seconds;
    return {
      year,
      completedInYear: cur.count,
      cumulativeCompleted: cumGames,
      hoursInYear: Math.round((cur.seconds / 3600) * 10) / 10,
      cumulativeHours: Math.round(cumSeconds / 3600),
      milestoneNumbers: milestonesByYear.get(year) ?? [],
    };
  });

  // 5. Day-of-Week Completion Breakdown (Mon = 0 .. Sun = 6)
  const dayOfWeekBreakdown: DayOfWeekItem[] = DAY_LABELS.map((label, dayIndex) => ({
    dayIndex,
    label,
    completedCount: 0,
    completedSeconds: 0,
  }));

  let datedFullCompletionCount = 0;
  for (const g of games) {
    if (!g.flags.completed) continue;
    const ms = fullDateToMs(g.completionDate);
    if (ms === null) continue;
    datedFullCompletionCount += 1;
    const utcDay = new Date(ms).getUTCDay(); // 0=Sun..6=Sat
    const mondayIdx = (utcDay + 6) % 7;
    dayOfWeekBreakdown[mondayIdx].completedCount += 1;
    dayOfWeekBreakdown[mondayIdx].completedSeconds += g.effectivePlaytimeSeconds;
  }

  // 6. Added-Year Cohort Survival Chart
  const cohortMap = new Map<number, GameEntry[]>();
  for (const g of games) {
    if (!g.addedTimestamp) continue;
    const y = new Date(g.addedTimestamp).getUTCFullYear();
    if (y < 2000 || y > 2100) continue;
    const list = cohortMap.get(y) ?? [];
    list.push(g);
    cohortMap.set(y, list);
  }

  const addedYearCohorts: AddedYearCohort[] = Array.from(cohortMap.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([year, list]) => {
      const total = list.length;
      const pct = (n: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0);
      const completed = list.filter((g) => g.primaryStatus === 'Completed').length;
      const retired = list.filter((g) => g.primaryStatus === 'Retired').length;
      const paused = list.filter((g) => g.primaryStatus === 'Paused').length;
      const playing = list.filter((g) => g.primaryStatus === 'Playing').length;
      const backlog = list.filter((g) => g.primaryStatus === 'Backlog').length;
      const unsure = list.filter((g) => g.primaryStatus === 'Unsure').length;
      return {
        year,
        totalAdded: total,
        completed,
        retired,
        paused,
        playing,
        backlog,
        unsure,
        completedPct: pct(completed),
        retiredPct: pct(retired),
        pausedPct: pct(paused),
        playingPct: pct(playing),
        backlogPct: pct(backlog),
        unsurePct: pct(unsure),
      };
    });

  // 7. Multitasking / Concurrency Analysis (overlapping [Start, End] spans)
  interface ActiveInterval {
    game: GameEntry;
    startMs: number;
    endMs: number;
  }

  const intervals: ActiveInterval[] = [];
  for (const g of games) {
    const startMs = fullDateToMs(g.startDate);
    if (startMs === null) continue;
    let endMs = fullDateToMs(g.completionDate);
    if (endMs === null && g.primaryStatus === 'Retired' && g.updatedTimestamp) {
      endMs = g.updatedTimestamp;
    }
    if (endMs === null || endMs < startMs) continue;
    const spanDays = (endMs - startMs) / MS_PER_DAY;
    if (spanDays > 1825) continue; // Ignore multi-decade outliers for concurrency
    intervals.push({ game: g, startMs, endMs });
  }

  // Monthly active game sets to find peak multitasking month
  const monthActiveMap = new Map<number, GameEntry[]>();
  for (const iv of intervals) {
    const startD = new Date(iv.startMs);
    const endD = new Date(iv.endMs);
    const startYm = startD.getUTCFullYear() * 12 + startD.getUTCMonth();
    const endYm = endD.getUTCFullYear() * 12 + endD.getUTCMonth();
    const cappedEndYm = Math.min(endYm, startYm + 36);
    for (let ym = startYm; ym <= cappedEndYm; ym++) {
      const arr = monthActiveMap.get(ym) ?? [];
      arr.push(iv.game);
      monthActiveMap.set(ym, arr);
    }
  }

  let peakConcurrent = 0;
  let peakYm: number | null = null;
  let peakMonthGames: GameEntry[] = [];
  for (const [ym, arr] of monthActiveMap.entries()) {
    if (arr.length > peakConcurrent) {
      peakConcurrent = arr.length;
      peakYm = ym;
      peakMonthGames = arr;
    }
  }

  // Per-game overlap count (how many total games overlapped with this run, including itself)
  const overlapCounts: Array<{ game: GameEntry; concurrentCount: number }> = intervals.map(
    (iv) => {
      let overlap = 0;
      for (const other of intervals) {
        if (other.startMs <= iv.endMs && other.endMs >= iv.startMs) {
          overlap += 1;
        }
      }
      return { game: iv.game, concurrentCount: overlap };
    }
  );

  const sortedOverlaps = overlapCounts.map((o) => o.concurrentCount).sort((a, b) => a - b);
  const concurrencyDefs: Array<{ id: string; label: string; min: number; max: number }> = [
    { id: 'solo', label: 'Focused (1–2 games)', min: 1, max: 3 },
    { id: 'moderate', label: 'Balanced (3–4 games)', min: 3, max: 5 },
    { id: 'heavy', label: 'Heavy Juggling (5+)', min: 5, max: Number.POSITIVE_INFINITY },
  ];

  const concurrencyBuckets: ConcurrencyBucket[] = concurrencyDefs.map((def) => {
    const matched = overlapCounts
      .filter((o) => o.concurrentCount >= def.min && o.concurrentCount < def.max)
      .map((o) => o.game);
    const comp = matched.filter((g) => g.flags.completed).length;
    const ret = matched.filter((g) => g.primaryStatus === 'Retired').length;
    const decided = comp + ret;
    return {
      id: def.id,
      label: def.label,
      gameCount: matched.length,
      completedCount: comp,
      retiredCount: ret,
      finishRatePercent: decided > 0 ? Math.round((comp / decided) * 1000) / 10 : null,
      averageRating: avgScore(matched),
    };
  });

  const multitasking: MultitaskingSummary = {
    analyzedRunsCount: intervals.length,
    medianConcurrent:
      sortedOverlaps.length > 0 ? Math.round((medianOf(sortedOverlaps) ?? 1) * 10) / 10 : null,
    peakConcurrent,
    peakMonthLabel:
      peakYm !== null
        ? `${MONTH_LABELS[peakYm % 12]} ${Math.floor(peakYm / 12)}`
        : null,
    peakMonthGames: peakMonthGames.slice(0, 8),
    buckets: concurrencyBuckets,
  };

  // 8. Solo vs. Social (Co-Op / Multi-Player) & Speedruns
  let coOpSeconds = 0;
  let multiPlayerSeconds = 0;
  let soloSeconds = 0;
  const socialGamesList: SocialSpeedrunSummary['topSocialGames'] = [];
  const speedrunGamesList: SocialSpeedrunSummary['speedrunGames'] = [];

  for (const g of games) {
    const social = g.coOpSeconds + g.multiPlayerSeconds;
    coOpSeconds += g.coOpSeconds;
    multiPlayerSeconds += g.multiPlayerSeconds;
    const soloPart = Math.max(0, g.effectivePlaytimeSeconds - social);
    soloSeconds += soloPart;

    if (social > 0) {
      socialGamesList.push({
        game: g,
        coOpSeconds: g.coOpSeconds,
        multiPlayerSeconds: g.multiPlayerSeconds,
        socialSeconds: social,
      });
    }

    if (g.speedAnySeconds > 0 || g.speed100Seconds > 0) {
      speedrunGamesList.push({
        game: g,
        speedAnySeconds: g.speedAnySeconds,
        speed100Seconds: g.speed100Seconds,
      });
    }
  }

  const socialSeconds = coOpSeconds + multiPlayerSeconds;
  const combinedSoloSocial = soloSeconds + socialSeconds;
  const socialSpeedrun: SocialSpeedrunSummary = {
    soloSeconds,
    coOpSeconds,
    multiPlayerSeconds,
    socialSeconds,
    soloSharePercent:
      combinedSoloSocial > 0 ? Math.round((soloSeconds / combinedSoloSocial) * 1000) / 10 : 100,
    socialSharePercent:
      combinedSoloSocial > 0 ? Math.round((socialSeconds / combinedSoloSocial) * 1000) / 10 : 0,
    topSocialGames: socialGamesList
      .sort((a, b) => b.socialSeconds - a.socialSeconds)
      .slice(0, 8),
    speedrunGames: speedrunGamesList
      .sort(
        (a, b) =>
          Math.max(b.speedAnySeconds, b.speed100Seconds) -
          Math.max(a.speedAnySeconds, a.speed100Seconds)
      )
      .slice(0, 8),
  };

  // 9. Personal GOTY & "Year's Boss" Timeline
  const completedByYearMap = new Map<number, GameEntry[]>();
  for (const g of datedCompleted) {
    const y = g.completionDate.year!;
    const arr = completedByYearMap.get(y) ?? [];
    arr.push(g);
    completedByYearMap.set(y, arr);
  }

  const yearlyHighlights: YearlyHighlightsItem[] = Array.from(completedByYearMap.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([year, list]) => {
      const rated = list.filter((g) => g.reviewScore !== null);
      const maxScore = rated.length > 0 ? Math.max(...rated.map((g) => g.reviewScore!)) : null;
      const gotyGames =
        maxScore !== null
          ? rated
              .filter((g) => g.reviewScore === maxScore)
              .sort((a, b) => b.effectivePlaytimeSeconds - a.effectivePlaytimeSeconds)
              .slice(0, 3)
          : [];

      const timed = list
        .filter((g) => g.effectivePlaytimeSeconds > 0)
        .sort((a, b) => b.effectivePlaytimeSeconds - a.effectivePlaytimeSeconds);

      return {
        year,
        completedCount: list.length,
        gotyGames,
        gotyScore: maxScore,
        bossGame: timed[0] ?? null,
      };
    });

  // 10. Notes & Retirement Reason Mining
  const gamesWithAnyNotes = games.filter((g) => g.hasAnyNotes).length;
  const gamesWithGeneralNotes = games.filter((g) => g.generalNotes.length > 0).length;
  const gamesWithReviewNotes = games.filter((g) => g.reviewNotes.length > 0).length;
  const gamesWithRetiredNotes = games.filter((g) => g.retiredNotes.length > 0).length;

  const longestNotesGames = games
    .map((g) => {
      const combined = [g.generalNotes, g.reviewNotes, g.retiredNotes]
        .filter(Boolean)
        .join(' · ');
      return {
        game: g,
        charCount: combined.length,
        excerpt: combined.replace(/\s+/g, ' ').slice(0, 110),
      };
    })
    .filter((item) => item.charCount > 0)
    .sort((a, b) => b.charCount - a.charCount)
    .slice(0, 6);

  const retiredTexts = games
    .filter((g) => g.primaryStatus === 'Retired')
    .map((g) => `${g.retiredNotes} ${g.generalNotes}`.trim())
    .filter(Boolean);

  const generalTexts = games
    .map((g) => `${g.generalNotes} ${g.reviewNotes}`.trim())
    .filter(Boolean);

  const notesMining: NotesMiningSummary = {
    gamesWithAnyNotes,
    gamesWithGeneralNotes,
    gamesWithReviewNotes,
    gamesWithRetiredNotes,
    noteCoveragePercent:
      games.length > 0 ? Math.round((gamesWithAnyNotes / games.length) * 1000) / 10 : 0,
    longestNotesGames,
    retiredKeywords: extractTopKeywords(retiredTexts, 'retired', 12),
    generalKeywords: extractTopKeywords(generalTexts, 'general', 14),
  };

  return {
    scatterPoints,
    quadrantCounts,
    qualityTimeTiers,
    completedVsRetiredScores: {
      completedAvg: avgScore(completedRated),
      completedRatedCount: completedRated.length,
      retiredAvg: avgScore(retiredRated),
      retiredRatedCount: retiredRated.length,
      buckets: scoreBuckets,
    },
    playstyleRatings,
    cumulativeGrowth,
    milestones,
    dayOfWeekBreakdown,
    datedFullCompletionCount,
    addedYearCohorts,
    multitasking,
    socialSpeedrun,
    yearlyHighlights,
    notesMining,
  };
}

export function computeYearCalendarHeatmap(
  games: GameEntry[],
  year: number
): { days: CalendarHeatmapDay[]; totalFullDatedInYear: number; activeDays: number } {
  const byDate = new Map<string, GameEntry[]>();
  let totalFullDatedInYear = 0;

  for (const g of games) {
    if (!g.flags.completed || g.completionDate.year !== year) continue;
    if (g.completionDate.precision !== 'full' || !g.completionDate.month || !g.completionDate.day) {
      continue;
    }
    const key = `${year}-${String(g.completionDate.month).padStart(2, '0')}-${String(
      g.completionDate.day
    ).padStart(2, '0')}`;
    const arr = byDate.get(key) ?? [];
    arr.push(g);
    byDate.set(key, arr);
    totalFullDatedInYear += 1;
  }

  const jan1 = new Date(Date.UTC(year, 0, 1));
  const jan1MondayOffset = (jan1.getUTCDay() + 6) % 7; // 0 = Mon .. 6 = Sun
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const totalDays = isLeap ? 366 : 365;

  const days: CalendarHeatmapDay[] = [];
  let activeDays = 0;

  for (let d = 0; d < totalDays; d++) {
    const dt = new Date(Date.UTC(year, 0, 1 + d));
    const m = dt.getUTCMonth() + 1;
    const dayNum = dt.getUTCDate();
    const dateStr = `${year}-${String(m).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    const dayOfWeek = (dt.getUTCDay() + 6) % 7;
    const weekIndex = Math.floor((d + jan1MondayOffset) / 7);
    const matched = byDate.get(dateStr) ?? [];
    if (matched.length > 0) activeDays += 1;

    days.push({
      dateStr,
      weekIndex,
      dayOfWeek,
      month: m,
      count: matched.length,
      totalSeconds: matched.reduce((s, g) => s + g.effectivePlaytimeSeconds, 0),
      games: matched,
    });
  }

  return { days, totalFullDatedInYear, activeDays };
}
