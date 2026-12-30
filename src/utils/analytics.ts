import {
  AgeBucket,
  CampaignPaceEntry,
  CampaignPaceSummary,
  DurationBucket,
  GameEntry,
  LengthRatingBucket,
  LibraryAnalytics,
  MonthlyActivityItem,
  MonthlyStreakSummary,
  MultiEntryTitleItem,
  PartialDate,
  PlatformEraYear,
  PlatformSummaryItem,
  PlaystyleBucket,
  PlaytimeConcentration,
  PrimaryStatus,
  RatingBucket,
  SeasonalMonthItem,
  ShelfToStartBucket,
  StatusSummaryItem,
  StorefrontSummaryItem,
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

const MS_PER_DAY = 86_400_000;

function fullPartialDateToMs(date: PartialDate): number | null {
  if (date.precision !== 'full' || !date.year || !date.month || !date.day) {
    return null;
  }
  return Date.UTC(date.year, date.month - 1, date.day);
}

function medianOf(sortedNumbers: number[]): number | null {
  if (sortedNumbers.length === 0) return null;
  const mid = Math.floor(sortedNumbers.length / 2);
  if (sortedNumbers.length % 2 === 1) {
    return sortedNumbers[mid];
  }
  return (sortedNumbers[mid - 1] + sortedNumbers[mid]) / 2;
}

function averageScoreOf(list: GameEntry[]): number | null {
  const rated = list.filter((g) => g.reviewScore !== null);
  if (rated.length === 0) return null;
  const total = rated.reduce((sum, g) => sum + (g.reviewScore ?? 0), 0);
  return Math.round((total / rated.length) * 10) / 10;
}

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
  const averageRating = averageScoreOf(games);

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

  // Platform breakdown (including finish rate)
  const platformMap = new Map<string, GameEntry[]>();
  for (const g of games) {
    const list = platformMap.get(g.platform) ?? [];
    list.push(g);
    platformMap.set(g.platform, list);
  }

  const platformBreakdown: PlatformSummaryItem[] = Array.from(platformMap.entries())
    .map(([platform, list]) => {
      const comp = list.filter((g) => g.flags.completed).length;
      const ret = list.filter((g) => g.primaryStatus === 'Retired').length;
      const decided = comp + ret;
      return {
        platform,
        totalGames: list.length,
        completedGames: comp,
        retiredGames: ret,
        pausedGames: list.filter((g) => g.primaryStatus === 'Paused').length,
        backlogGames: list.filter((g) => g.primaryStatus === 'Backlog').length,
        totalSeconds: list.reduce((s, g) => s + g.effectivePlaytimeSeconds, 0),
        ratedCount: list.filter((g) => g.reviewScore !== null).length,
        averageRating: averageScoreOf(list),
        finishRatePercent: decided > 0 ? Math.round((comp / decided) * 1000) / 10 : null,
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

  // Length vs. Rating sweet spot + Short Gems & Long Slogs
  const lengthRatingDefs: Array<{ id: string; label: string; minH: number; maxH: number }> = [
    { id: 'under5', label: '< 5h', minH: 0, maxH: 5 },
    { id: '5-15', label: '5–15h', minH: 5, maxH: 15 },
    { id: '15-40', label: '15–40h', minH: 15, maxH: 40 },
    { id: '40-80', label: '40–80h', minH: 40, maxH: 80 },
    { id: '80plus', label: '80h+', minH: 80, maxH: Number.POSITIVE_INFINITY },
  ];

  const timedGames = games.filter((g) => g.effectivePlaytimeSeconds > 0);
  const lengthVsRatingBuckets: LengthRatingBucket[] = lengthRatingDefs.map((def) => {
    const matches = timedGames.filter((g) => {
      const h = g.effectivePlaytimeSeconds / 3600;
      return h >= def.minH && h < def.maxH;
    });
    const rated = matches.filter((g) => g.reviewScore !== null);
    return {
      id: def.id,
      label: def.label,
      count: matches.length,
      ratedCount: rated.length,
      averageRating: averageScoreOf(matches),
      totalSeconds: matches.reduce((s, g) => s + g.effectivePlaytimeSeconds, 0),
    };
  });

  const shortGems = [...ratedGames]
    .filter(
      (g) =>
        g.effectivePlaytimeSeconds > 0 &&
        g.effectivePlaytimeSeconds <= 12 * 3600 &&
        (g.reviewScore ?? 0) >= 80
    )
    .sort((a, b) => {
      if ((b.reviewScore ?? 0) !== (a.reviewScore ?? 0)) {
        return (b.reviewScore ?? 0) - (a.reviewScore ?? 0);
      }
      return a.effectivePlaytimeSeconds - b.effectivePlaytimeSeconds;
    })
    .slice(0, 8);

  const longSlogs = [...ratedGames]
    .filter(
      (g) =>
        g.effectivePlaytimeSeconds >= 10 * 3600 &&
        (g.reviewScore ?? 100) <= 50
    )
    .sort((a, b) => {
      if ((a.reviewScore ?? 100) !== (b.reviewScore ?? 100)) {
        return (a.reviewScore ?? 100) - (b.reviewScore ?? 100);
      }
      return b.effectivePlaytimeSeconds - a.effectivePlaytimeSeconds;
    })
    .slice(0, 8);

  // Playtime concentration (Pareto / Top-Heavy Index) + Marathon Leaderboard
  const sortedByPlaytime = [...timedGames].sort(
    (a, b) => b.effectivePlaytimeSeconds - a.effectivePlaytimeSeconds
  );
  const sumTopN = (n: number) =>
    sortedByPlaytime.slice(0, n).reduce((s, g) => s + g.effectivePlaytimeSeconds, 0);

  const top10Seconds = sumTopN(10);
  const top25Seconds = sumTopN(25);
  const top50Seconds = sumTopN(50);
  const sortedPlaytimeAsc = sortedByPlaytime
    .map((g) => g.effectivePlaytimeSeconds)
    .reverse();

  const playtimeConcentration: PlaytimeConcentration = {
    timedGameCount: sortedByPlaytime.length,
    top10SharePercent:
      totalPlaytimeSeconds > 0 ? Math.round((top10Seconds / totalPlaytimeSeconds) * 1000) / 10 : 0,
    top25SharePercent:
      totalPlaytimeSeconds > 0 ? Math.round((top25Seconds / totalPlaytimeSeconds) * 1000) / 10 : 0,
    top50SharePercent:
      totalPlaytimeSeconds > 0 ? Math.round((top50Seconds / totalPlaytimeSeconds) * 1000) / 10 : 0,
    top10Hours: Math.round(top10Seconds / 3600),
    medianSeconds: Math.round(medianOf(sortedPlaytimeAsc) ?? 0),
    averageSeconds:
      sortedByPlaytime.length > 0
        ? Math.round(totalPlaytimeSeconds / sortedByPlaytime.length)
        : 0,
    marathonGames: sortedByPlaytime.slice(0, 8),
  };

  // Replays & Multi-Entry Titles
  const titleGroups = new Map<string, GameEntry[]>();
  for (const g of games) {
    const key = g.title.trim().toLowerCase();
    const list = titleGroups.get(key) ?? [];
    list.push(g);
    titleGroups.set(key, list);
  }

  const multiEntryTitles: MultiEntryTitleItem[] = Array.from(titleGroups.values())
    .filter((entries) => entries.length >= 2 || entries.some((e) => e.flags.replay))
    .map((entries) => {
      const platforms = Array.from(new Set(entries.map((e) => e.platform)));
      const scores = entries
        .map((e) => e.reviewScore)
        .filter((s): s is number => s !== null);
      return {
        title: entries[0].title,
        entryCount: entries.length,
        hasReplayFlag: entries.some((e) => e.flags.replay),
        platforms,
        totalSeconds: entries.reduce((s, e) => s + e.effectivePlaytimeSeconds, 0),
        completedCount: entries.filter((e) => e.flags.completed).length,
        highestScore: scores.length > 0 ? Math.max(...scores) : null,
        entries,
      };
    })
    .sort((a, b) => {
      if (b.totalSeconds !== a.totalSeconds) return b.totalSeconds - a.totalSeconds;
      return b.entryCount - a.entryCount;
    });

  // Storefront breakdown (only populated storefronts)
  const storefrontMap = new Map<string, GameEntry[]>();
  for (const g of games) {
    const store = g.storefront.trim();
    if (!store) continue;
    const list = storefrontMap.get(store) ?? [];
    list.push(g);
    storefrontMap.set(store, list);
  }

  const storefrontBreakdown: StorefrontSummaryItem[] = Array.from(storefrontMap.entries())
    .map(([storefront, list]) => {
      const comp = list.filter((g) => g.flags.completed).length;
      const ret = list.filter((g) => g.primaryStatus === 'Retired').length;
      const decided = comp + ret;
      return {
        storefront,
        totalGames: list.length,
        completedGames: comp,
        retiredGames: ret,
        totalSeconds: list.reduce((s, g) => s + g.effectivePlaytimeSeconds, 0),
        finishRatePercent: decided > 0 ? Math.round((comp / decided) * 1000) / 10 : null,
        averageRating: averageScoreOf(list),
      };
    })
    .sort((a, b) => b.totalGames - a.totalGames);

  // Yearly timeline (completions, hours, avg score) + Burn Rate (added vs cleared)
  const completionYearSet = new Set<number>();
  const burnYearSet = new Set<number>();
  const completedByYear = new Map<
    number,
    { count: number; seconds: number; ratingSum: number; ratedCount: number }
  >();
  const addedByYear = new Map<number, number>();
  const retiredByYear = new Map<number, number>();
  const clearedCompletedByYear = new Map<number, number>();

  let partialCompletionDateCount = 0;
  let undatedCompletedCount = 0;

  for (const g of games) {
    if (g.addedTimestamp) {
      const addedYear = new Date(g.addedTimestamp).getUTCFullYear();
      addedByYear.set(addedYear, (addedByYear.get(addedYear) ?? 0) + 1);
      burnYearSet.add(addedYear);
    }

    if (g.primaryStatus === 'Retired' && g.updatedTimestamp) {
      const retYear = new Date(g.updatedTimestamp).getUTCFullYear();
      retiredByYear.set(retYear, (retiredByYear.get(retYear) ?? 0) + 1);
      burnYearSet.add(retYear);
    }

    if (g.flags.completed) {
      if (g.completionDate.year) {
        const y = g.completionDate.year;
        completionYearSet.add(y);
        burnYearSet.add(y);
        clearedCompletedByYear.set(y, (clearedCompletedByYear.get(y) ?? 0) + 1);

        const cur = completedByYear.get(y) ?? {
          count: 0,
          seconds: 0,
          ratingSum: 0,
          ratedCount: 0,
        };
        cur.count += 1;
        cur.seconds += g.effectivePlaytimeSeconds;
        if (g.reviewScore !== null) {
          cur.ratingSum += g.reviewScore;
          cur.ratedCount += 1;
        }
        completedByYear.set(y, cur);

        if (g.completionDate.precision !== 'full') {
          partialCompletionDateCount += 1;
        }
      } else {
        undatedCompletedCount += 1;
        if (g.updatedTimestamp) {
          const fallbackYear = new Date(g.updatedTimestamp).getUTCFullYear();
          clearedCompletedByYear.set(
            fallbackYear,
            (clearedCompletedByYear.get(fallbackYear) ?? 0) + 1
          );
          burnYearSet.add(fallbackYear);
        }
      }
    }
  }

  const buildYearItem = (year: number, cumulativeCompleted: number): YearlyTimelineItem => {
    const entry = completedByYear.get(year) ?? {
      count: 0,
      seconds: 0,
      ratingSum: 0,
      ratedCount: 0,
    };
    const addedCount = addedByYear.get(year) ?? 0;
    const retiredCount = retiredByYear.get(year) ?? 0;
    const clearedComp = clearedCompletedByYear.get(year) ?? entry.count;
    const clearedCount = clearedComp + retiredCount;
    return {
      year,
      completedCount: entry.count,
      completedSeconds: entry.seconds,
      addedCount,
      retiredCount,
      clearedCount,
      netBacklogDelta: addedCount - clearedCount,
      ratedCount: entry.ratedCount,
      averageRating:
        entry.ratedCount > 0
          ? Math.round((entry.ratingSum / entry.ratedCount) * 10) / 10
          : null,
      cumulativeCompleted,
    };
  };

  const sortedCompletionYears = Array.from(completionYearSet).sort((a, b) => a - b);
  let runningTotal = 0;
  const yearlyTimeline: YearlyTimelineItem[] = sortedCompletionYears.map((year) => {
    const entry = completedByYear.get(year);
    runningTotal += entry?.count ?? 0;
    return buildYearItem(year, runningTotal);
  });

  const sortedBurnYears = Array.from(burnYearSet)
    .filter((y) => (addedByYear.get(y) ?? 0) > 0 || (retiredByYear.get(y) ?? 0) > 0)
    .sort((a, b) => a - b);
  let burnCumulative = 0;
  const burnRateTimeline: YearlyTimelineItem[] = sortedBurnYears.map((year) => {
    burnCumulative += completedByYear.get(year)?.count ?? 0;
    return buildYearItem(year, burnCumulative);
  });

  const availableCompletionYears = [...sortedCompletionYears].reverse();

  // All-Time Seasonal Rhythm & Consecutive Monthly Streaks
  const seasonalRhythm: SeasonalMonthItem[] = MONTH_LABELS.map((label, idx) => ({
    month: idx + 1,
    label,
    completedCount: 0,
    completedSeconds: 0,
  }));

  const yearMonthBuckets = new Map<
    number,
    { year: number; month: number; count: number; seconds: number }
  >();

  for (const g of completedGames) {
    if (!g.completionDate.year || !g.completionDate.month) continue;
    const m = g.completionDate.month;
    if (m < 1 || m > 12) continue;

    seasonalRhythm[m - 1].completedCount += 1;
    seasonalRhythm[m - 1].completedSeconds += g.effectivePlaytimeSeconds;

    const ymIndex = g.completionDate.year * 12 + (m - 1);
    const existing = yearMonthBuckets.get(ymIndex) ?? {
      year: g.completionDate.year,
      month: m,
      count: 0,
      seconds: 0,
    };
    existing.count += 1;
    existing.seconds += g.effectivePlaytimeSeconds;
    yearMonthBuckets.set(ymIndex, existing);
  }

  const sortedYmIndices = Array.from(yearMonthBuckets.keys()).sort((a, b) => a - b);
  let longestStreakMonths = 0;
  let bestStartIdx: number | null = null;
  let bestEndIdx: number | null = null;

  let curLen = 0;
  let curStart: number | null = null;
  let prevIdx: number | null = null;

  for (const idx of sortedYmIndices) {
    if (prevIdx !== null && idx === prevIdx + 1) {
      curLen += 1;
    } else {
      curLen = 1;
      curStart = idx;
    }
    if (curLen >= longestStreakMonths) {
      longestStreakMonths = curLen;
      bestStartIdx = curStart;
      bestEndIdx = idx;
    }
    prevIdx = idx;
  }

  const formatYmIndex = (idx: number | null): string | null => {
    if (idx === null) return null;
    const y = Math.floor(idx / 12);
    const m = idx % 12;
    return `${MONTH_LABELS[m]} ${y}`;
  };

  let bestMonthItem: { year: number; month: number; count: number; seconds: number } | null = null;
  for (const item of yearMonthBuckets.values()) {
    if (
      !bestMonthItem ||
      item.count > bestMonthItem.count ||
      (item.count === bestMonthItem.count && item.seconds > bestMonthItem.seconds)
    ) {
      bestMonthItem = item;
    }
  }

  const seasonDefs: Array<{ label: string; months: number[] }> = [
    { label: 'Winter (Dec–Feb)', months: [12, 1, 2] },
    { label: 'Spring (Mar–May)', months: [3, 4, 5] },
    { label: 'Summer (Jun–Aug)', months: [6, 7, 8] },
    { label: 'Autumn (Sep–Nov)', months: [9, 10, 11] },
  ];
  const seasonCounts = seasonDefs
    .map((s) => ({
      label: s.label,
      count: s.months.reduce((sum, m) => sum + seasonalRhythm[m - 1].completedCount, 0),
    }))
    .sort((a, b) => b.count - a.count);

  const monthlyStreak: MonthlyStreakSummary = {
    longestStreakMonths,
    streakStartLabel: formatYmIndex(bestStartIdx),
    streakEndLabel: formatYmIndex(bestEndIdx),
    bestMonthLabel: bestMonthItem
      ? `${MONTH_LABELS[bestMonthItem.month - 1]} ${bestMonthItem.year}`
      : null,
    bestMonthCount: bestMonthItem?.count ?? 0,
    bestMonthSeconds: bestMonthItem?.seconds ?? 0,
    busiestSeasonLabel: seasonCounts[0]?.count > 0 ? seasonCounts[0].label : null,
    busiestSeasonCount: seasonCounts[0]?.count ?? 0,
  };

  // Campaign Pace & Intensity (Start Date -> Completion Date)
  const campaignEntries: CampaignPaceEntry[] = [];
  for (const g of completedGames) {
    const startMs = fullPartialDateToMs(g.startDate);
    const endMs = fullPartialDateToMs(g.completionDate);
    if (startMs === null || endMs === null || endMs < startMs) continue;
    const rawDays = Math.round((endMs - startMs) / MS_PER_DAY);
    if (rawDays > 10_000) continue; // Guard against placeholder dates
    const calendarDays = Math.max(1, rawDays + 1);
    const hours = g.effectivePlaytimeSeconds / 3600;
    const hoursPerDay = Math.round((hours / calendarDays) * 10) / 10;
    campaignEntries.push({
      game: g,
      calendarDays,
      hoursPerDay,
    });
  }

  const sortedDays = campaignEntries.map((c) => c.calendarDays).sort((a, b) => a - b);
  const validPaceEntries = campaignEntries.filter(
    (c) => c.game.effectivePlaytimeSeconds > 0 && c.hoursPerDay <= 24
  );
  const sortedPace = validPaceEntries.map((c) => c.hoursPerDay).sort((a, b) => a - b);

  const fastestMarathons = [...validPaceEntries]
    .filter((c) => c.game.effectivePlaytimeSeconds >= 5 * 3600)
    .sort((a, b) => {
      if (b.hoursPerDay !== a.hoursPerDay) return b.hoursPerDay - a.hoursPerDay;
      return b.game.effectivePlaytimeSeconds - a.game.effectivePlaytimeSeconds;
    })
    .slice(0, 6);

  const longestSlowBurns = [...campaignEntries]
    .filter((c) => c.calendarDays >= 7)
    .sort((a, b) => b.calendarDays - a.calendarDays)
    .slice(0, 6);

  const campaignPace: CampaignPaceSummary = {
    timedCampaignCount: campaignEntries.length,
    medianDays: sortedDays.length > 0 ? Math.round(medianOf(sortedDays) ?? 0) : null,
    averageDays:
      sortedDays.length > 0
        ? Math.round(sortedDays.reduce((s, d) => s + d, 0) / sortedDays.length)
        : null,
    medianHoursPerDay:
      sortedPace.length > 0 ? Math.round((medianOf(sortedPace) ?? 0) * 10) / 10 : null,
    fastestMarathons,
    longestSlowBurns,
  };

  // Platform Era Timeline (top platforms per completion year)
  const platformEraTimeline: PlatformEraYear[] = sortedCompletionYears.map((year) => {
    const yearCompleted = completedGames.filter((g) => g.completionDate.year === year);
    const counts = new Map<string, number>();
    for (const g of yearCompleted) {
      counts.set(g.platform, (counts.get(g.platform) ?? 0) + 1);
    }
    const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const total = yearCompleted.length;
    const topThree = sorted.slice(0, 3);
    const otherCount = sorted.slice(3).reduce((sum, [, c]) => sum + c, 0);

    const topPlatforms = topThree.map(([platform, count]) => ({
      platform,
      count,
      sharePercent: total > 0 ? Math.round((count / total) * 100) : 0,
    }));
    if (otherCount > 0) {
      topPlatforms.push({
        platform: 'Other',
        count: otherCount,
        sharePercent: total > 0 ? Math.round((otherCount / total) * 100) : 0,
      });
    }

    return {
      year,
      totalCompleted: total,
      topPlatforms,
    };
  });

  // Shelf-to-Start Wait (Added -> Start Date)
  const shelfDefs: Array<{ id: string; label: string; minD: number; maxD: number }> = [
    { id: 'immediate', label: 'Started immediately (< 7d)', minD: 0, maxD: 7 },
    { id: 'quarter', label: 'Within 3 months', minD: 7, maxD: 92 },
    { id: 'year', label: '3–12 months wait', minD: 92, maxD: 365 },
    { id: 'long', label: '1–3 years wait', minD: 365, maxD: 1096 },
    { id: 'vault', label: '3+ years in backlog', minD: 1096, maxD: Number.POSITIVE_INFINITY },
  ];

  const shelfPairs: Array<{ game: GameEntry; waitDays: number }> = [];
  for (const g of games) {
    if (!g.addedTimestamp) continue;
    const startMs = fullPartialDateToMs(g.startDate);
    if (startMs === null) continue;
    // Allow same-day adds/starts (up to 1 day timezone slack -> clamp to 0)
    const diffDays = Math.round((startMs - g.addedTimestamp) / MS_PER_DAY);
    if (diffDays < -1 || diffDays > 10_000) continue;
    shelfPairs.push({ game: g, waitDays: Math.max(0, diffDays) });
  }

  const shelfToStartBuckets: ShelfToStartBucket[] = shelfDefs.map((def) => {
    const matches = shelfPairs
      .filter((p) => p.waitDays >= def.minD && p.waitDays < def.maxD)
      .map((p) => p.game);
    const comp = matches.filter((g) => g.flags.completed).length;
    const ret = matches.filter((g) => g.primaryStatus === 'Retired').length;
    const decided = comp + ret;
    return {
      id: def.id,
      label: def.label,
      count: matches.length,
      completedCount: comp,
      retiredCount: ret,
      finishRatePercent: decided > 0 ? Math.round((comp / decided) * 1000) / 10 : null,
      averageRating: averageScoreOf(matches),
    };
  });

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
  const cleanAgeDefs: Array<{ id: string; label: string; minD: number; maxD: number }> = [
    { id: 'fresh', label: '< 6 mo', minD: 0, maxD: 183 },
    { id: 'half-year', label: '6–12 mo', minD: 183, maxD: 365 },
    { id: 'one-two', label: '1–2 yrs', minD: 365, maxD: 730 },
    { id: 'two-four', label: '2–4 yrs', minD: 730, maxD: 1461 },
    { id: 'veteran', label: '4+ yrs', minD: 1461, maxD: Number.POSITIVE_INFINITY },
  ];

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
    lengthVsRatingBuckets,
    shortGems,
    longSlogs,
    playtimeConcentration,
    multiEntryTitles,
    storefrontBreakdown,
    currentlyPlaying: playingGames.sort(
      (a, b) => b.effectivePlaytimeSeconds - a.effectivePlaytimeSeconds
    ),
    yearlyTimeline,
    burnRateTimeline,
    availableCompletionYears,
    partialCompletionDateCount,
    undatedCompletedCount,
    seasonalRhythm,
    monthlyStreak,
    campaignPace,
    platformEraTimeline,
    completionLengthBuckets,
    playstyleBreakdown,
    backlogAgeBuckets,
    oldestBacklogGames,
    shelfToStartBuckets,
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
