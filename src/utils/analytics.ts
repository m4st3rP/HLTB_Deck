import {
  AgeBucket,
  DurationBucket,
  GameEntry,
  LibraryAnalytics,
  MonthlyActivityItem,
  PlatformSummaryItem,
  PlaystyleBucket,
  PrimaryStatus,
  RatingBucket,
  StatusSummaryItem,
  YearlyTimelineItem,
} from '../types/hltb';

const PRIMARY_STATUS_ORDER: PrimaryStatus[] = [
  'Completed',
  'Retired',
  'Backlog',
  'Paused',
  'Playing',
  'Unsure',
];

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

export function computeAnalytics(games: GameEntry[]): LibraryAnalytics {
  const totalEntries = games.length;
  const uniqueTitles = new Set(games.map((g) => g.title.toLowerCase())).size;

  const completedGames = games.filter((g) => g.flags.completed);
  const retiredGames = games.filter((g) => g.primaryStatus === 'Retired');
  const playingGames = games.filter((g) => g.primaryStatus === 'Playing');
  const pausedGames = games
    .filter((g) => g.primaryStatus === 'Paused')
    .sort((a, b) => b.effectivePlaytimeSeconds - a.effectivePlaytimeSeconds);
  const pureBacklogGames = games.filter((g) => g.primaryStatus === 'Backlog');
  const unsureGames = games.filter((g) => g.primaryStatus === 'Unsure');

  const completedCount = completedGames.length;
  const retiredCount = retiredGames.length;
  const decidedDenominator = completedCount + retiredCount;
  const completionRatePercent =
    decidedDenominator > 0 ? Math.round((completedCount / decidedDenominator) * 1000) / 10 : 0;

  const totalPlaytimeSeconds = games.reduce((sum, g) => sum + g.effectivePlaytimeSeconds, 0);

  const ratedGames = games.filter((g) => g.reviewScore !== null);
  const ratedCount = ratedGames.length;
  const unratedCount = totalEntries - ratedCount;
  const averageRating =
    ratedCount > 0
      ? Math.round((ratedGames.reduce((sum, g) => sum + (g.reviewScore ?? 0), 0) / ratedCount) * 10) / 10
      : null;

  // Status breakdown (mutually exclusive primaryStatus + rawFlagCount for transparency)
  const rawFlagCountFor = (status: PrimaryStatus): number => {
    switch (status) {
      case 'Completed':
        return games.filter((g) => g.flags.completed).length;
      case 'Retired':
        return games.filter((g) => g.flags.retired).length;
      case 'Backlog':
        return games.filter((g) => g.flags.backlog).length;
      case 'Paused':
        return games.filter((g) => g.flags.paused).length;
      case 'Playing':
        return games.filter((g) => g.flags.playing).length;
      case 'Unsure':
        return games.filter((g) => g.flags.unsure).length;
    }
  };

  const statusBreakdown: StatusSummaryItem[] = PRIMARY_STATUS_ORDER.map((status) => {
    const group = games.filter((g) => g.primaryStatus === status);
    return {
      status,
      count: group.length,
      rawFlagCount: rawFlagCountFor(status),
      totalSeconds: group.reduce((sum, g) => sum + g.effectivePlaytimeSeconds, 0),
      sharePercent: totalEntries > 0 ? Math.round((group.length / totalEntries) * 1000) / 10 : 0,
    };
  });

  // Platform breakdown
  const platformMap = new Map<string, GameEntry[]>();
  for (const g of games) {
    const list = platformMap.get(g.platform) ?? [];
    list.push(g);
    platformMap.set(g.platform, list);
  }

  const platformBreakdown: PlatformSummaryItem[] = Array.from(platformMap.entries())
    .map(([platform, list]) => {
      const rated = list.filter((g) => g.reviewScore !== null);
      const avg =
        rated.length > 0
          ? Math.round((rated.reduce((s, g) => s + (g.reviewScore ?? 0), 0) / rated.length) * 10) / 10
          : null;
      return {
        platform,
        totalGames: list.length,
        completedGames: list.filter((g) => g.flags.completed).length,
        retiredGames: list.filter((g) => g.primaryStatus === 'Retired').length,
        pausedGames: list.filter((g) => g.primaryStatus === 'Paused').length,
        backlogGames: list.filter((g) => g.primaryStatus === 'Backlog').length,
        totalSeconds: list.reduce((s, g) => s + g.effectivePlaytimeSeconds, 0),
        ratedCount: rated.length,
        averageRating: avg,
      };
    })
    .sort((a, b) => b.totalGames - a.totalGames);

  // Rating histogram (10 to 100 in 10-point buckets, excluding null/0)
  const ratingHistogram: RatingBucket[] = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((score) => ({
    score,
    label: `${score}`,
    count: ratedGames.filter((g) => {
      const s = g.reviewScore ?? 0;
      if (score === 10) return s >= 1 && s <= 15;
      if (score === 100) return s >= 96 && s <= 100;
      return s >= score - 4 && s <= score + 5;
    }).length,
  }));

  const topRatedGames = [...ratedGames]
    .filter((g) => (g.reviewScore ?? 0) >= 90)
    .sort((a, b) => {
      if ((b.reviewScore ?? 0) !== (a.reviewScore ?? 0)) {
        return (b.reviewScore ?? 0) - (a.reviewScore ?? 0);
      }
      return b.effectivePlaytimeSeconds - a.effectivePlaytimeSeconds;
    });

  // Yearly timeline
  const yearSet = new Set<number>();
  const completedByYear = new Map<number, { count: number; seconds: number }>();
  const addedByYear = new Map<number, number>();
  let partialCompletionDateCount = 0;
  let undatedCompletedCount = 0;

  for (const g of games) {
    if (g.addedTimestamp) {
      const addedYear = new Date(g.addedTimestamp).getUTCFullYear();
      addedByYear.set(addedYear, (addedByYear.get(addedYear) ?? 0) + 1);
    }

    if (g.flags.completed) {
      if (g.completionDate.year) {
        const y = g.completionDate.year;
        yearSet.add(y);
        const cur = completedByYear.get(y) ?? { count: 0, seconds: 0 };
        cur.count += 1;
        cur.seconds += g.effectivePlaytimeSeconds;
        completedByYear.set(y, cur);
        if (g.completionDate.precision !== 'full') {
          partialCompletionDateCount += 1;
        }
      } else {
        undatedCompletedCount += 1;
      }
    }
  }

  const sortedYears = Array.from(yearSet).sort((a, b) => a - b);
  let runningTotal = 0;
  const yearlyTimeline: YearlyTimelineItem[] = sortedYears.map((year) => {
    const entry = completedByYear.get(year) ?? { count: 0, seconds: 0 };
    runningTotal += entry.count;
    return {
      year,
      completedCount: entry.count,
      completedSeconds: entry.seconds,
      addedCount: addedByYear.get(year) ?? 0,
      cumulativeCompleted: runningTotal,
    };
  });

  const availableCompletionYears = [...sortedYears].reverse();

  // Completion length buckets (only completed games with >0 logged time)
  const timedCompleted = completedGames.filter((g) => g.effectivePlaytimeSeconds > 0);
  const lengthDefs: Array<{ id: string; label: string; minH: number; maxH: number }> = [
    { id: 'bite', label: '< 2h', minH: 0, maxH: 2 },
    { id: 'short', label: '2–10h', minH: 2, maxH: 10 },
    { id: 'medium', label: '10–30h', minH: 10, maxH: 30 },
    { id: 'long', label: '30–70h', minH: 30, maxH: 70 },
    { id: 'epic', label: '70h+', minH: 70, maxH: Number.POSITIVE_INFINITY },
  ];

  const completionLengthBuckets: DurationBucket[] = lengthDefs.map((def) => {
    const matches = timedCompleted.filter((g) => {
      const h = g.effectivePlaytimeSeconds / 3600;
      return h >= def.minH && h < def.maxH;
    });
    return {
      id: def.id,
      label: def.label,
      count: matches.length,
      totalSeconds: matches.reduce((s, g) => s + g.effectivePlaytimeSeconds, 0),
    };
  });

  // Playstyle breakdown for completed games
  const playstyleMap = new Map<string, { count: number; totalSeconds: number }>();
  const addPlaystyle = (label: string, seconds: number) => {
    const cur = playstyleMap.get(label) ?? { count: 0, totalSeconds: 0 };
    cur.count += 1;
    cur.totalSeconds += seconds;
    playstyleMap.set(label, cur);
  };

  for (const g of completedGames) {
    if (g.completionistSeconds > 0) {
      addPlaystyle('Completionist', g.completionistSeconds);
    } else if (g.mainPlusSidesSeconds > 0) {
      addPlaystyle('Main + Sides', g.mainPlusSidesSeconds);
    } else if (g.mainStorySeconds > 0) {
      addPlaystyle('Main Story', g.mainStorySeconds);
    } else if (g.multiPlayerSeconds > 0 || g.coOpSeconds > 0) {
      addPlaystyle('Multi-Player / Co-Op', g.multiPlayerSeconds + g.coOpSeconds);
    } else if (g.effectivePlaytimeSeconds > 0) {
      addPlaystyle('General Progress', g.effectivePlaytimeSeconds);
    } else {
      addPlaystyle('Unlogged Time', 0);
    }
  }

  const playstyleBreakdown: PlaystyleBucket[] = Array.from(playstyleMap.entries())
    .map(([label, val]) => ({ label, ...val }))
    .sort((a, b) => b.count - a.count);

  // Backlog age buckets (pure backlog games)
  const ageDefs: Array<{ id: string; label: string; minD: number; maxD: number }> = [
    { id: 'fresh', label: '< 6 months', minD: 0, maxD: 183 },
    { id: 'half-year', label: '6–12 months', minD: 183, maxD: 365 },
    { id: 'one-two', label: '1–2 years', minD: 365, maxD: 730 },
    { id: 'two-four', label: '2–4 years', minD: 730, maxD: 1461 },
    { id: 'veteran', label: '4+ years', minD: 1461, maxH: Number.POSITIVE_INFINITY } as never,
  ];
  // Clean definition without cast
  const cleanAgeDefs: Array<{ id: string; label: string; minD: number; maxD: number }> = [
    { id: 'fresh', label: '< 6 mo', minD: 0, maxD: 183 },
    { id: 'half-year', label: '6–12 mo', minD: 183, maxD: 365 },
    { id: 'one-two', label: '1–2 yrs', minD: 365, maxD: 730 },
    { id: 'two-four', label: '2–4 yrs', minD: 730, maxD: 1461 },
    { id: 'veteran', label: '4+ yrs', minD: 1461, maxD: Number.POSITIVE_INFINITY },
  ];
  void ageDefs;

  const backlogAgeBuckets: AgeBucket[] = cleanAgeDefs.map((def) => {
    const matches = pureBacklogGames.filter((g) => {
      const d = g.backlogAgeDays ?? 0;
      return d >= def.minD && d < def.maxD;
    });
    return {
      id: def.id,
      label: def.label,
      count: matches.length,
      games: matches,
    };
  });

  const oldestBacklogGames = [...pureBacklogGames].sort(
    (a, b) => (b.backlogAgeDays ?? -1) - (a.backlogAgeDays ?? -1)
  );

  const totalPausedSeconds = pausedGames.reduce((sum, g) => sum + g.effectivePlaytimeSeconds, 0);

  // Retirement drop-off buckets
  const dropDefs: Array<{ id: string; label: string; minS: number; maxS: number }> = [
    { id: 'unlogged', label: 'No time logged', minS: 0, maxS: 1 },
    { id: 'bounce', label: 'Quick bounce (< 1h)', minS: 1, maxS: 3600 },
    { id: 'early', label: 'Early drop (1–5h)', minS: 3600, maxS: 18000 },
    { id: 'mid', label: 'Mid drop (5–20h)', minS: 18000, maxS: 72000 },
    { id: 'deep', label: 'Deep drop (20h+)', minS: 72000, maxS: Number.POSITIVE_INFINITY },
  ];

  const retirementDropBuckets: DurationBucket[] = dropDefs.map((def) => {
    const matches = retiredGames.filter((g) => {
      const s = g.effectivePlaytimeSeconds;
      return s >= def.minS && s < def.maxS;
    });
    return {
      id: def.id,
      label: def.label,
      count: matches.length,
      totalSeconds: matches.reduce((sum, g) => sum + g.effectivePlaytimeSeconds, 0),
    };
  });

  const allPlatforms = platformBreakdown.map((p) => p.platform);

  return {
    totalEntries,
    uniqueTitles,
    completedCount,
    retiredCount,
    playingCount: playingGames.length,
    pausedCount: pausedGames.length,
    pureBacklogCount: pureBacklogGames.length,
    unsureCount: unsureGames.length,
    completionRatePercent,
    totalPlaytimeSeconds,
    averageRating,
    ratedCount,
    unratedCount,
    statusBreakdown,
    platformBreakdown,
    ratingHistogram,
    topRatedGames,
    currentlyPlaying: playingGames.sort(
      (a, b) => b.effectivePlaytimeSeconds - a.effectivePlaytimeSeconds
    ),
    yearlyTimeline,
    availableCompletionYears,
    partialCompletionDateCount,
    undatedCompletedCount,
    completionLengthBuckets,
    playstyleBreakdown,
    backlogAgeBuckets,
    oldestBacklogGames,
    pausedGames,
    totalPausedSeconds,
    retirementDropBuckets,
    allPlatforms,
  };
}

export function computeMonthlyBreakdown(
  games: GameEntry[],
  year: number
): { months: MonthlyActivityItem[]; yearOnlyCount: number } {
  const months: MonthlyActivityItem[] = MONTH_LABELS.map((label, idx) => ({
    month: idx + 1,
    label,
    completedCount: 0,
    completedSeconds: 0,
    games: [],
  }));

  let yearOnlyCount = 0;

  for (const g of games) {
    if (!g.flags.completed || g.completionDate.year !== year) continue;
    if (g.completionDate.month && g.completionDate.month >= 1 && g.completionDate.month <= 12) {
      const bucket = months[g.completionDate.month - 1];
      bucket.completedCount += 1;
      bucket.completedSeconds += g.effectivePlaytimeSeconds;
      bucket.games.push(g);
    } else {
      yearOnlyCount += 1;
    }
  }

  return { months, yearOnlyCount };
}
