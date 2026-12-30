import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseDurationSeconds,
  parseHltbCsv,
  parsePartialDate,
  parseRawCsvRows,
} from './csvParser';
import { computeAnalytics, computeMonthlyBreakdown } from './analytics';
import { computeDeepAnalytics, computeYearCalendarHeatmap } from './deepAnalytics';
import {
  computeWeightedCandidates,
  createTournament,
  filterPickerCandidates,
  getCurrentMatchup,
  getTournamentProgress,
  pickWeightedCandidate,
  undoTournamentVote,
  voteTournamentMatchup,
} from './pickerEngine';
import {
  clearAllLocalData,
  CSV_STORAGE_KEY,
  DEFAULT_PICKER_PREFS,
  loadPickerPreferences,
  loadSavedCsv,
  PREFS_STORAGE_KEY,
  saveCustomCsv,
  savePickerPreferences,
} from './storage';

const HEADER =
  '"Title","Platform","Playing","Backlog","Replay","Custom-1","Paused","Unsure","Completed","Retired","Retired Notes","Start Date","Completion Date","Playthrough","Progress","Main Story","Main Story Notes","Main + Sides","Main + Sides Notes","Completionist","Completionist Notes","Speed Any%","Speed Any% Notes","Speed 100%","Speed 100% Notes","Co-Op","Multi-Player","General Notes","Storefront","Review","Review Notes","Added","Updated"';

function makeRow(fields: Partial<Record<string, string>>): string {
  const cols = [
    fields.Title ?? 'Sample Game',
    fields.Platform ?? 'PC',
    fields.Playing ?? '',
    fields.Backlog ?? '',
    fields.Replay ?? '',
    fields.Custom1 ?? '',
    fields.Paused ?? '',
    fields.Unsure ?? '',
    fields.Completed ?? '',
    fields.Retired ?? '',
    fields.RetiredNotes ?? '',
    fields.StartDate ?? '',
    fields.CompletionDate ?? '',
    fields.Playthrough ?? '',
    fields.Progress ?? '--',
    fields.MainStory ?? '--',
    fields.MainStoryNotes ?? '',
    fields.MainPlusSides ?? '--',
    fields.MainPlusSidesNotes ?? '',
    fields.Completionist ?? '--',
    fields.CompletionistNotes ?? '',
    fields.SpeedAny ?? '--',
    fields.SpeedAnyNotes ?? '',
    fields.Speed100 ?? '--',
    fields.Speed100Notes ?? '',
    fields.CoOp ?? '--',
    fields.MultiPlayer ?? '--',
    fields.GeneralNotes ?? '',
    fields.Storefront ?? '',
    fields.ReviewScore ?? '0',
    fields.ReviewNotes ?? '',
    fields.Added ?? '2024-01-10 12:00:00',
    fields.Updated ?? '2025-12-01 12:00:00',
  ];
  return cols.map((v) => `"${v.replace(/"/g, '""')}"`).join(',');
}

// Self-contained representative HLTB CSV fixture with zero personal data
const SAMPLE_CSV = [
  HEADER,
  // Playing + Completed with multiline notes (3-month streak: Apr, May, Jun 2025)
  makeRow({
    Title: 'Chrono Arena',
    Platform: 'PC',
    Playing: 'X',
    Completed: 'X',
    StartDate: '2025-05-01',
    CompletionDate: '2025-06-15',
    Progress: '120:30:00',
    MainStory: '40:00:00',
    CoOp: '12:00:00',
    MultiPlayer: '08:00:00',
    GeneralNotes: 'Campaign done\nDLC run (12h)\nextra notes: coop next',
    Storefront: 'Steam',
    ReviewScore: '90',
    ReviewNotes: 'Fantastic tactical combat and memorable soundtrack throughout.',
    Added: '2025-01-01 10:00:00',
    Updated: '2026-01-15 10:00:00',
  }),
  // Fast marathon & Short Gem (8h in 2 days -> 4h/day, score 100)
  makeRow({
    Title: 'Neon Sprint',
    Platform: 'PC',
    Completed: 'X',
    StartDate: '2025-05-10',
    CompletionDate: '2025-05-11',
    Progress: '08:00:00',
    MainStory: '08:00:00',
    SpeedAny: '01:45:00',
    Speed100: '03:10:00',
    GeneralNotes: 'Tight arcade movement and crisp soundtrack.',
    Storefront: 'Steam',
    ReviewScore: '100',
    Added: '2025-05-09 10:00:00',
    Updated: '2025-05-11 20:00:00',
  }),
  // Completed with fallback playtime when Progress is "--" (Apr 2025)
  makeRow({
    Title: 'Starlight Trilogy 3',
    Platform: 'PC',
    Completed: 'X',
    StartDate: '2025-01-10',
    CompletionDate: '2025-04-20',
    Progress: '--',
    MainPlusSides: '47:44:24',
    Storefront: 'GOG',
    ReviewScore: '80',
    Added: '2023-06-01 10:00:00',
    Updated: '2025-04-20 10:00:00',
  }),
  // Completed with partial month date + Replay duplicate title (Sep 2025)
  makeRow({
    Title: 'Pixel Tactics',
    Platform: 'Nintendo Switch',
    Completed: 'X',
    CompletionDate: '2025-09-00',
    Progress: '28:15:00',
    MainStory: '28:15:00',
    Storefront: 'eShop',
    ReviewScore: '100',
    Added: '2022-04-12 10:00:00',
    Updated: '2025-09-10 10:00:00',
  }),
  makeRow({
    Title: 'Pixel Tactics',
    Platform: 'PC',
    Replay: 'X',
    Completed: 'X',
    CompletionDate: '2024-06-15',
    Progress: '16:00:00',
    Storefront: 'Steam',
    ReviewScore: '90',
    Added: '2024-06-01 10:00:00',
    Updated: '2024-06-15 10:00:00',
  }),
  // Long Slog (25h, score 40, retired)
  makeRow({
    Title: 'Endless Grind IV',
    Platform: 'PC',
    Retired: 'X',
    RetiredNotes: 'Repetitive grinding and sluggish pacing made me bounce.',
    StartDate: '2021-08-05',
    Progress: '25:15:00',
    Storefront: 'Steam',
    ReviewScore: '40',
    Added: '2021-08-01 10:00:00',
    Updated: '2022-02-01 10:00:00',
  }),
  // Unsure entry
  makeRow({
    Title: 'Mystery Prototype',
    Platform: '',
    Unsure: 'X',
    Progress: '--',
    ReviewScore: '0',
    Added: '2024-02-01 10:00:00',
    Updated: '2024-02-01 10:00:00',
  }),
  // Stray-quote HLTB export quirk row
  '"STRAYQUOTE"","","","X","","","","","","","","","","","--","--","","--","","--","","--","","--","","--","--","","","0","","2023-05-01 00:00:00","2023-05-01 00:00:00"',
  // Paused + Backlog overlap (must resolve to Paused, not double counted)
  makeRow({
    Title: 'Infinite Horizon',
    Platform: 'PC',
    Backlog: 'X',
    Paused: 'X',
    Progress: '42:38:00',
    GeneralNotes: 'Chapter 9 save slot',
    Storefront: 'Steam',
    ReviewScore: '0',
    Added: '2024-03-01 00:00:00',
    Updated: '2025-07-22 00:00:00',
  }),
  makeRow({
    Title: 'Tactical Squad 2',
    Platform: 'PC',
    Backlog: 'X',
    Paused: 'X',
    Progress: '18:20:00',
    Storefront: 'Steam',
    Added: '2022-01-15 00:00:00',
    Updated: '2024-11-10 00:00:00',
  }),
  makeRow({
    Title: 'Wasteland Classics',
    Platform: 'PC',
    Backlog: 'X',
    Paused: 'X',
    Progress: '08:05:00',
    Storefront: 'GOG',
    Added: '2021-05-20 00:00:00',
    Updated: '2025-02-01 00:00:00',
  }),
  // Unstarted Backlog entries (8 more so Backlog + Paused = 12 candidates for 11-game bracket test)
  ...Array.from({ length: 8 }, (_, idx) =>
    makeRow({
      Title: `Backlog Quest ${idx + 1}`,
      Platform: idx % 2 === 0 ? 'PC' : 'Nintendo Switch',
      Backlog: 'X',
      Progress: '--',
      Storefront: idx % 2 === 0 ? 'Steam' : 'eShop',
      ReviewScore: '0',
      Added: `${2020 + (idx % 5)}-0${(idx % 8) + 1}-15 00:00:00`,
      Updated: `${2020 + (idx % 5)}-0${(idx % 8) + 1}-15 00:00:00`,
    })
  ),
].join('\n');

test('parseRawCsvRows handles multiline notes, escaped quotes, and stray quote quirk with zero column mismatch', () => {
  const rows = parseRawCsvRows(SAMPLE_CSV);
  assert.equal(rows.length, 20); // 1 header + 19 data rows
  const headerLen = rows[0].length;
  assert.equal(headerLen, 33);

  const mismatched = rows.filter((r) => r.length !== headerLen);
  assert.equal(mismatched.length, 0, `Found ${mismatched.length} rows with column count mismatch`);

  const stray = rows.find((r) => r[0].startsWith('STRAYQUOTE'));
  assert.ok(stray, 'Expected stray-quote row to parse');
  assert.equal(stray[3], 'X', 'Expected Backlog column to remain aligned');
});

test('parseHltbCsv parses multiline notes, fallback durations, unrated zeros, and Paused priority', () => {
  const parsed = parseHltbCsv(SAMPLE_CSV);
  assert.equal(parsed.warnings.length, 0, `Unexpected warnings: ${parsed.warnings.join('; ')}`);
  assert.equal(parsed.games.length, 19);

  const active = parsed.games.find((g) => g.title === 'Chrono Arena');
  assert.ok(active);
  assert.equal(active.primaryStatus, 'Playing');
  assert.equal(active.flags.completed, true);
  assert.ok(active.generalNotes.includes('DLC run (12h)'));
  assert.ok(active.generalNotes.includes('extra notes: coop next'));
  assert.equal(active.progressSeconds, 120 * 3600 + 30 * 60);

  const fallback = parsed.games.find((g) => g.title === 'Starlight Trilogy 3');
  assert.ok(fallback);
  assert.equal(fallback.progressSeconds, 0);
  assert.equal(fallback.effectivePlaytimeSeconds, 47 * 3600 + 44 * 60 + 24);

  const unrated = parsed.games.find((g) => g.title === 'Backlog Quest 1');
  assert.ok(unrated);
  assert.equal(unrated.reviewScore, null);
  assert.equal(unrated.primaryStatus, 'Backlog');

  const paused = parsed.games.find((g) => g.title === 'Infinite Horizon');
  assert.ok(paused);
  assert.equal(paused.flags.backlog, true);
  assert.equal(paused.flags.paused, true);
  assert.equal(paused.primaryStatus, 'Paused');
});

test('parseDurationSeconds and parsePartialDate handle edge cases', () => {
  assert.equal(parseDurationSeconds('--'), 0);
  assert.equal(parseDurationSeconds('00:14:00'), 14 * 60);
  assert.equal(parseDurationSeconds('462:25:00'), 462 * 3600 + 25 * 60);

  const partialMonth = parsePartialDate('2019-04-00');
  assert.equal(partialMonth.year, 2019);
  assert.equal(partialMonth.month, 4);
  assert.equal(partialMonth.day, null);
  assert.equal(partialMonth.precision, 'month');

  const partialYear = parsePartialDate('2015-00-00');
  assert.equal(partialYear.year, 2015);
  assert.equal(partialYear.month, null);
  assert.equal(partialYear.precision, 'year');
});

test('computeAnalytics produces consistent totals, extended insights, streaks, pace, and burn rate', () => {
  const { games } = parseHltbCsv(SAMPLE_CSV);
  const stats = computeAnalytics(games);

  const sumPrimary = stats.statusBreakdown.reduce((s, item) => s + item.count, 0);
  assert.equal(sumPrimary, stats.totalEntries);
  assert.equal(stats.ratedCount, 6);
  assert.equal(stats.pausedCount, 3);
  assert.equal(stats.pureBacklogCount, 9);

  const sumRatings = stats.ratingHistogram.reduce((s, b) => s + b.count, 0);
  assert.equal(sumRatings, stats.ratedCount);

  // Extended insights: Short Gems & Long Slogs
  assert.equal(stats.shortGems.length, 1);
  assert.equal(stats.shortGems[0].title, 'Neon Sprint');
  assert.equal(stats.longSlogs.length, 1);
  assert.equal(stats.longSlogs[0].title, 'Endless Grind IV');

  // Playtime concentration & Marathon Leaderboard
  assert.equal(stats.playtimeConcentration.marathonGames[0].title, 'Chrono Arena');
  assert.ok(stats.playtimeConcentration.top10SharePercent > 90);
  assert.ok(stats.playtimeConcentration.medianSeconds > 0);

  // Multi-entry / Replay titles
  assert.equal(stats.multiEntryTitles.length, 1);
  assert.equal(stats.multiEntryTitles[0].title, 'Pixel Tactics');
  assert.equal(stats.multiEntryTitles[0].entryCount, 2);
  assert.equal(stats.multiEntryTitles[0].hasReplayFlag, true);

  // Storefront breakdown & Platform finish rate
  const steam = stats.storefrontBreakdown.find((s) => s.storefront === 'Steam');
  assert.ok(steam && steam.totalGames >= 8);
  const pc = stats.platformBreakdown.find((p) => p.platform === 'PC');
  assert.ok(pc && pc.finishRatePercent !== null && pc.finishRatePercent > 50);

  // Seasonal rhythm & consecutive streak (Apr, May, Jun 2025 -> 3 months)
  assert.equal(stats.seasonalRhythm.length, 12);
  assert.equal(stats.monthlyStreak.longestStreakMonths, 3);
  assert.equal(stats.monthlyStreak.streakStartLabel, 'Apr 2025');
  assert.equal(stats.monthlyStreak.streakEndLabel, 'Jun 2025');

  // Campaign pace (Start -> Completion)
  assert.equal(stats.campaignPace.timedCampaignCount, 3);
  assert.equal(stats.campaignPace.fastestMarathons[0].game.title, 'Neon Sprint');
  assert.equal(stats.campaignPace.fastestMarathons[0].hoursPerDay, 4);
  assert.equal(stats.campaignPace.longestSlowBurns[0].game.title, 'Starlight Trilogy 3');

  // Shelf-to-start wait buckets
  const immediate = stats.shelfToStartBuckets.find((b) => b.id === 'immediate');
  assert.ok(immediate && immediate.count === 2);

  // Burn rate timeline & yearly average rating
  const y2025 = stats.yearlyTimeline.find((y) => y.year === 2025);
  assert.ok(y2025 && y2025.averageRating !== null && y2025.averageRating >= 90);
  assert.ok(stats.burnRateTimeline.length >= 4);

  // Platform era timeline
  const era2025 = stats.platformEraTimeline.find((e) => e.year === 2025);
  assert.ok(era2025 && era2025.totalCompleted === 4);

  const { months } = computeMonthlyBreakdown(games, 2025);
  assert.equal(months.length, 12);
  const sum2025 = months.reduce((s, m) => s + m.completedCount, 0);
  assert.equal(sum2025, 4);
});

test('weighted randomizer filters cleanly and computes valid probability distribution', () => {
  const { games } = parseHltbCsv(SAMPLE_CSV);
  const candidates = filterPickerCandidates(games, {
    poolMode: 'both',
    platform: 'ALL',
    progressFilter: 'any',
    searchQuery: '',
    excludedIds: [],
  });
  assert.equal(candidates.length, 12);

  const weighted = computeWeightedCandidates(candidates, {
    pausedBoost: 3.0,
    ageBias: 'older',
    ageStrength: 2.0,
    sunkTimeBoost: 2.0,
  });

  const probSum = weighted.reduce((s, w) => s + w.probabilityPercent, 0);
  assert.ok(probSum >= 98 && probSum <= 102, `Expected probability sum ~100%, got ${probSum}`);

  const pickedFirst = pickWeightedCandidate(weighted, 0.001);
  const pickedLast = pickWeightedCandidate(weighted, 0.999);
  assert.ok(pickedFirst && pickedLast);
  assert.equal(pickedFirst.game.id, weighted[0].game.id);
  assert.equal(pickedLast.game.id, weighted[weighted.length - 1].game.id);
});

test('tournament engine completes non-power-of-two brackets cleanly and supports undo', () => {
  const { games } = parseHltbCsv(SAMPLE_CSV);
  const candidates = filterPickerCandidates(games, {
    poolMode: 'both',
    platform: 'ALL',
    progressFilter: 'any',
    searchQuery: '',
    excludedIds: [],
  });

  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  let state = createTournament(candidates, 11, rng);
  assert.equal(state.entrants.length, 11);
  assert.equal(state.status, 'active');

  const firstMatch = getCurrentMatchup(state);
  assert.ok(firstMatch && firstMatch.right);
  const afterVote = voteTournamentMatchup(state, 'left');
  assert.equal(afterVote.history.length, 1);

  const afterUndo = undoTournamentVote(afterVote);
  assert.equal(afterUndo.history.length, 0);
  assert.equal(getCurrentMatchup(afterUndo)?.left.id, firstMatch.left.id);

  state = afterUndo;
  let votes = 0;
  while (state.status === 'active' && votes < 30) {
    state = voteTournamentMatchup(state, votes % 2 === 0 ? 'left' : 'right');
    votes += 1;
  }

  assert.equal(state.status, 'champion');
  assert.equal(votes, 10, 'Single-elimination 11-game bracket must resolve in exactly 10 human votes');
  assert.ok(state.champion);
  assert.ok(state.runnerUp);
  assert.ok(state.championPath.length >= 2);
  assert.equal(getTournamentProgress(state).percent, 100);
});

test('computeDeepAnalytics and computeYearCalendarHeatmap compute all 10 deep insight metrics accurately', () => {
  const { games } = parseHltbCsv(SAMPLE_CSV);
  const deep = computeDeepAnalytics(games);

  // 1. Scatter plot & quadrants
  assert.equal(deep.scatterPoints.length, 6);
  assert.equal(deep.quadrantCounts.shortGems, 1); // Neon Sprint (8h, 100)
  assert.equal(deep.quadrantCounts.sunkCosts, 1); // Endless Grind IV (25.25h, 40)
  assert.equal(deep.quadrantCounts.masterpieceEpics, 4);

  // 2. Quality of time invested sums ~100%
  const qualitySum = deep.qualityTimeTiers.reduce((s, t) => s + t.sharePercent, 0);
  assert.ok(qualitySum >= 98 && qualitySum <= 102, `Expected quality share ~100%, got ${qualitySum}`);
  const loved = deep.qualityTimeTiers.find((t) => t.id === 'loved');
  assert.ok(loved && loved.gameCount === 5);

  // 3. Completed vs Retired score comparison & Playstyle ratings
  assert.ok(
    deep.completedVsRetiredScores.completedAvg !== null &&
      deep.completedVsRetiredScores.completedAvg >= 90
  );
  assert.equal(deep.completedVsRetiredScores.retiredAvg, 40);
  assert.equal(deep.completedVsRetiredScores.buckets.length, 10);
  assert.ok(deep.playstyleRatings.length >= 2);

  // 4. Cumulative growth & milestones
  assert.equal(deep.cumulativeGrowth.length, 2); // 2024 and 2025
  assert.equal(deep.cumulativeGrowth[1].cumulativeCompleted, 5);
  assert.equal(deep.milestones.length, 1); // #1 milestone unlocked
  assert.equal(deep.milestones[0].milestoneNumber, 1);
  assert.equal(deep.milestones[0].game.title, 'Pixel Tactics');

  // 5. Day-of-week & 365-day calendar heatmap
  assert.equal(deep.dayOfWeekBreakdown.length, 7);
  assert.equal(deep.datedFullCompletionCount, 4); // 2024-06-15, 2025-04-20, 2025-05-11, 2025-06-15
  const heatmap2025 = computeYearCalendarHeatmap(games, 2025);
  assert.equal(heatmap2025.days.length, 365);
  assert.equal(heatmap2025.totalFullDatedInYear, 3);
  assert.equal(heatmap2025.activeDays, 3);
  const may11 = heatmap2025.days.find((d) => d.dateStr === '2025-05-11');
  assert.ok(may11 && may11.count === 1 && may11.games[0].title === 'Neon Sprint');

  // 6. Added-year cohort survival
  assert.ok(deep.addedYearCohorts.length >= 4);
  const cohort2025 = deep.addedYearCohorts.find((c) => c.year === 2025);
  assert.ok(cohort2025 && cohort2025.totalAdded === 2);

  // 7. Multitasking / Concurrency (Chrono Arena 2025-05-01..06-15 overlaps Neon Sprint 2025-05-10..05-11)
  assert.equal(deep.multitasking.analyzedRunsCount, 4);
  assert.ok(deep.multitasking.peakConcurrent >= 2);
  assert.equal(deep.multitasking.peakMonthLabel, 'May 2025');

  // 8. Solo vs Social & Speedrun Spotlight
  assert.equal(deep.socialSpeedrun.coOpSeconds, 12 * 3600);
  assert.equal(deep.socialSpeedrun.multiPlayerSeconds, 8 * 3600);
  assert.equal(deep.socialSpeedrun.topSocialGames.length, 1);
  assert.equal(deep.socialSpeedrun.speedrunGames.length, 1);
  assert.equal(deep.socialSpeedrun.speedrunGames[0].game.title, 'Neon Sprint');

  // 9. Personal GOTY & Year's Boss
  const highlights2025 = deep.yearlyHighlights.find((h) => h.year === 2025);
  assert.ok(highlights2025);
  assert.equal(highlights2025.gotyScore, 100);
  assert.equal(highlights2025.bossGame?.title, 'Chrono Arena');

  // 10. Notes & Retirement Reason Mining
  assert.equal(deep.notesMining.gamesWithRetiredNotes, 1);
  assert.equal(deep.notesMining.gamesWithReviewNotes, 1);
  assert.ok(deep.notesMining.gamesWithAnyNotes >= 4);
  assert.ok(
    deep.notesMining.generalKeywords.some((k) => k.word === 'soundtrack' && k.count === 2)
  );
  assert.ok(deep.notesMining.longestNotesGames.length >= 1);
});

test('CSV parser preserves valid RFC 4180 quotes containing "," alongside CRLF, BOM, and stray-quote fallback', () => {
  const validWithQuotedComma = [
    '\uFEFF' + HEADER,
    makeRow({
      Title: 'Dialogue Quest',
      Platform: 'PC',
      Completed: 'X',
      GeneralNotes: 'Boss said "Yes","No" in act 2',
      ReviewScore: '85',
    }),
  ].join('\r\n');

  const parsedStrict = parseHltbCsv(validWithQuotedComma);
  assert.equal(parsedStrict.warnings.length, 0);
  assert.equal(parsedStrict.games.length, 1);
  assert.equal(parsedStrict.games[0].generalNotes, 'Boss said "Yes","No" in act 2');

  // Missing required header throws clean validation error
  assert.throws(
    () => parseHltbCsv('"Name","System"\n"Game","PC"'),
    /Missing expected HowLongToBeat columns/
  );
});

test('parsePartialDate rejects impossible calendar dates and playtime/ID/review edge cases work deterministically', () => {
  const feb31 = parsePartialDate('2025-02-31');
  assert.equal(feb31.year, 2025);
  assert.equal(feb31.month, 2);
  assert.equal(feb31.day, null);
  assert.equal(feb31.precision, 'month');

  const leapOk = parsePartialDate('2024-02-29');
  assert.equal(leapOk.day, 29);
  assert.equal(leapOk.precision, 'full');

  const csv = [
    HEADER,
    // Replay timer (2h) smaller than Completionist (80h) must preserve 80h effective playtime
    makeRow({
      Title: 'Replay RPG',
      Platform: 'PC',
      Completed: 'X',
      Progress: '02:00:00',
      Completionist: '80:00:00',
      ReviewScore: '95',
      Added: '',
      Updated: '',
      CompletionDate: '2025-03-10',
    }),
    // Speedrun-only entry with Progress "--"
    makeRow({
      Title: 'Speed Champ',
      Platform: 'PC',
      Completed: 'X',
      Progress: '--',
      SpeedAny: '01:15:00',
      ReviewScore: '105', // Out-of-range score -> null
      Added: '',
      Updated: '',
    }),
    // Malformed non-numeric review -> null
    makeRow({
      Title: 'Text Rating',
      Platform: 'PC',
      Completed: 'X',
      ReviewScore: '90pts',
    }),
    // Status precedence checks
    makeRow({ Title: 'Paused Retired', Paused: 'X', Retired: 'X' }),
    makeRow({ Title: 'Playing Retired', Playing: 'X', Retired: 'X' }),
    makeRow({ Title: 'No Flags At All' }),
  ].join('\n');

  const parsedA = parseHltbCsv(csv);
  // Reverse row order to verify IDs stay deterministic without rowIndex
  const lines = csv.split('\n');
  const parsedB = parseHltbCsv([lines[0], ...lines.slice(1).reverse()].join('\n'));

  const rpgA = parsedA.games.find((g) => g.title === 'Replay RPG')!;
  const rpgB = parsedB.games.find((g) => g.title === 'Replay RPG')!;
  assert.equal(rpgA.effectivePlaytimeSeconds, 80 * 3600);
  assert.equal(rpgA.id, rpgB.id, 'Game ID should remain stable when CSV row order changes');

  const speed = parsedA.games.find((g) => g.title === 'Speed Champ')!;
  assert.equal(speed.effectivePlaytimeSeconds, 75 * 60);
  assert.equal(speed.reviewScore, null);

  const textRate = parsedA.games.find((g) => g.title === 'Text Rating')!;
  assert.equal(textRate.reviewScore, null);

  assert.equal(parsedA.games.find((g) => g.title === 'Paused Retired')?.primaryStatus, 'Retired');
  assert.equal(parsedA.games.find((g) => g.title === 'Playing Retired')?.primaryStatus, 'Playing');
  assert.equal(parsedA.games.find((g) => g.title === 'No Flags At All')?.primaryStatus, 'Unsure');
});

test('analytics reconciles burn rate, excludes null backlog ages, computes true even median, and avoids premature slicing', () => {
  const rows = [
    HEADER,
    // Completion-only year 2018 (added in 2020, completed date 2018)
    makeRow({
      Title: 'Retro Clear',
      Completed: 'X',
      CompletionDate: '2018-06-15',
      Added: '2020-01-01 00:00:00',
      Updated: '2020-01-01 00:00:00',
      Progress: '10:00:00',
      ReviewScore: '90',
    }),
    // 10 Short Gems + 4 tied GOTYs in 2025 to verify zero premature truncation
    ...Array.from({ length: 10 }, (_, idx) =>
      makeRow({
        Title: `Short Gem ${idx + 1}`,
        Completed: 'X',
        CompletionDate: `2025-01-${String(idx + 10).padStart(2, '0')}`,
        Progress: '05:00:00',
        MainStory: '05:00:00',
        ReviewScore: idx < 4 ? '100' : '85',
        Added: '2025-01-01 00:00:00',
        Updated: '2025-02-01 00:00:00',
      })
    ),
    // 4 Backlog entries with known ages (10, 20, 40, 100 days before 2025-06-01 -> even median = 30) + 1 with blank Added
    makeRow({ Title: 'Wait 10d', Backlog: 'X', Added: '2025-05-22 00:00:00', Updated: '2025-06-01 00:00:00' }),
    makeRow({ Title: 'Wait 20d', Backlog: 'X', Added: '2025-05-12 00:00:00', Updated: '2025-06-01 00:00:00' }),
    makeRow({ Title: 'Wait 40d', Backlog: 'X', Added: '2025-04-22 00:00:00', Updated: '2025-06-01 00:00:00' }),
    makeRow({ Title: 'Wait 100d', Backlog: 'X', Added: '2025-02-21 00:00:00', Updated: '2025-06-01 00:00:00' }),
    makeRow({ Title: 'Wait Unknown', Backlog: 'X', Added: '', Updated: '2025-06-01 00:00:00' }),
  ];

  const { games } = parseHltbCsv(rows.join('\n'));
  const stats = computeAnalytics(games);
  const deep = computeDeepAnalytics(games);

  // Burn rate includes completion-only year 2018 & clearedCompletedCount + retiredCount === clearedCount
  const burn2018 = stats.burnRateTimeline.find((y) => y.year === 2018);
  assert.ok(burn2018, 'Expected completion-only year 2018 in burnRateTimeline');
  assert.equal(burn2018.clearedCompletedCount, 1);
  for (const row of stats.burnRateTimeline) {
    assert.equal(row.clearedCompletedCount + row.retiredCount, row.clearedCount);
  }

  // Unsliced shortGems (10 Short Gems + Retro Clear at 10h/90 = 11) and tied GOTYs (4)
  assert.equal(stats.shortGems.length, 11);
  const hl2025 = deep.yearlyHighlights.find((y) => y.year === 2025);
  assert.ok(hl2025);
  assert.equal(hl2025.gotyGames.length, 4);

  // Null backlog age excluded from < 6 mo bucket, tracked separately, and true even-length median = average of middle two
  assert.equal(stats.unknownBacklogAgeCount, 1);
  const bucketTotal = stats.backlogAgeBuckets.reduce((s, b) => s + b.count, 0);
  assert.equal(bucketTotal, 4);
  const knownAges = games
    .filter((g) => g.primaryStatus === 'Backlog' && g.backlogAgeDays !== null)
    .map((g) => g.backlogAgeDays!)
    .sort((a, b) => a - b);
  assert.equal(knownAges.length, 4);
  const expectedEvenMedian = Math.round((knownAges[1] + knownAges[2]) / 2);
  assert.notEqual(expectedEvenMedian, knownAges[2], 'Test fixture must distinguish even median from upper-middle index');
  assert.equal(stats.medianBacklogAgeDays, expectedEvenMedian);
});

test('sweep-line concurrency distinguishes sequential weekend runs from true simultaneous juggling and Solo vs Social handles missing Progress', () => {
  const rows = [
    HEADER,
    // 1 long RPG spanning Jan 1 .. Jun 30
    makeRow({
      Title: 'Long Campaign',
      Completed: 'X',
      StartDate: '2025-01-01',
      CompletionDate: '2025-06-30',
      Progress: '--',
      MainStory: '60:00:00',
      CoOp: '10:00:00',
      Added: '2025-01-01 00:00:00',
      Updated: '2025-06-30 00:00:00',
    }),
    // 4 short non-overlapping weekend games inside Jan..Jun -> max simultaneous at any moment is 2 (Long Campaign + 1 weekend game), NOT 5!
    makeRow({
      Title: 'Weekend 1',
      Completed: 'X',
      StartDate: '2025-02-01',
      CompletionDate: '2025-02-02',
      Progress: '04:00:00',
      Added: '2025-02-01 00:00:00',
      Updated: '2025-02-02 00:00:00',
    }),
    makeRow({
      Title: 'Weekend 2',
      Completed: 'X',
      StartDate: '2025-03-01',
      CompletionDate: '2025-03-02',
      Progress: '04:00:00',
      Added: '2025-03-01 00:00:00',
      Updated: '2025-03-02 00:00:00',
    }),
    makeRow({
      Title: 'Weekend 3',
      Completed: 'X',
      StartDate: '2025-04-01',
      CompletionDate: '2025-04-02',
      Progress: '04:00:00',
      Added: '2025-04-01 00:00:00',
      Updated: '2025-04-02 00:00:00',
    }),
    makeRow({
      Title: 'Weekend 4',
      Completed: 'X',
      StartDate: '2025-05-01',
      CompletionDate: '2025-05-02',
      Progress: '04:00:00',
      Added: '2025-05-01 00:00:00',
      Updated: '2025-05-02 00:00:00',
    }),
  ];

  const { games } = parseHltbCsv(rows.join('\n'));
  const deep = computeDeepAnalytics(games);

  // Peak simultaneous games on any single day must be 2, not 5
  assert.equal(deep.multitasking.peakConcurrent, 2);
  const heavy = deep.multitasking.buckets.find((b) => b.id === 'heavy');
  assert.equal(heavy?.gameCount, 0);

  // Solo vs Social when Long Campaign has Progress "--", MainStory 60h, CoOp 10h -> soloHours includes full 60h + 16h weekend = 76h
  assert.equal(deep.socialSpeedrun.soloSeconds, 76 * 3600);
  assert.equal(deep.socialSpeedrun.socialSeconds, 10 * 3600);
});

test('tournament resolves all byes strictly in Round 0 for non-power-of-two brackets and supports undo from Champion state', () => {
  const { games } = parseHltbCsv(SAMPLE_CSV);
  const candidates = filterPickerCandidates(games, {
    poolMode: 'both',
    platform: 'ALL',
    progressFilter: 'any',
    searchQuery: '',
    excludedIds: [],
  });

  // < 2 candidates throws
  assert.throws(() => createTournament(candidates.slice(0, 1), 'all'), /At least 2/i);

  for (const size of [5, 7, 11]) {
    let seed = 100 + size;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    let state = createTournament(candidates, size, rng);
    assert.ok(typeof state.id === 'string' && state.id.length > 0);

    let votes = 0;
    while (state.status === 'active' && votes < 40) {
      state = voteTournamentMatchup(state, 'left');
      votes += 1;
    }

    assert.equal(state.status, 'champion');
    assert.equal(votes, size - 1);

    // Verify ZERO byes exist in any round after Round 0
    for (let r = 1; r < state.rounds.length; r += 1) {
      for (const m of state.rounds[r]) {
        assert.notEqual(
          m.right,
          null,
          `Unexpected bye in round ${r} for bracket size ${size}`
        );
      }
    }

    // Undo from Champion state returns to Final matchup and allows picking the other finalist
    const firstChampionId = state.champion!.id;
    const undone = undoTournamentVote(state);
    assert.equal(undone.status, 'active');
    assert.equal(undone.champion, null);
    assert.equal(undone.history.length, size - 2);

    const revoted = voteTournamentMatchup(undone, 'right');
    assert.equal(revoted.status, 'champion');
    assert.notEqual(revoted.champion!.id, firstChampionId);
  }
});

test('storage helpers recover from corrupted JSON, report QuotaExceededError, and wipe both keys on clearAllLocalData', () => {
  const store = new Map<string, string>();
  let throwOnSet = false;
  const mockStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      if (throwOnSet) {
        throw new Error('QuotaExceededError');
      }
      store.set(key, value);
    },
  } as Storage;

  const original = (globalThis as unknown as { localStorage?: Storage }).localStorage;
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });

  try {
    // Corrupted JSON recovers cleanly
    store.set(CSV_STORAGE_KEY, '{broken json');
    store.set(PREFS_STORAGE_KEY, 'not valid json');
    assert.equal(loadSavedCsv(), null);
    assert.deepEqual(loadPickerPreferences(), DEFAULT_PICKER_PREFS);

    // Normal save + load
    const okResult = saveCustomCsv('a,b\n1,2', 'test.csv', 1);
    assert.equal(okResult.persisted, true);
    assert.equal(loadSavedCsv()?.meta.fileName, 'test.csv');

    savePickerPreferences({
      ...DEFAULT_PICKER_PREFS,
      shortlistedIds: ['game-1'],
    });
    assert.deepEqual(loadPickerPreferences().shortlistedIds, ['game-1']);

    // clearAllLocalData wipes BOTH keys
    clearAllLocalData();
    assert.equal(store.has(CSV_STORAGE_KEY), false);
    assert.equal(store.has(PREFS_STORAGE_KEY), false);

    // QuotaExceededError reports persisted: false gracefully
    throwOnSet = true;
    const quotaResult = saveCustomCsv('a,b\n1,2', 'huge.csv', 1);
    assert.equal(quotaResult.persisted, false);
    assert.equal(quotaResult.meta.fileName, 'huge.csv');
  } finally {
    if (original === undefined) {
      delete (globalThis as unknown as { localStorage?: Storage }).localStorage;
    } else {
      Object.defineProperty(globalThis, 'localStorage', {
        value: original,
        configurable: true,
        writable: true,
      });
    }
  }
});


