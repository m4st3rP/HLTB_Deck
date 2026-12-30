export type PrimaryStatus =
  | 'Playing'
  | 'Paused'
  | 'Backlog'
  | 'Completed'
  | 'Retired'
  | 'Unsure';

export interface StatusFlags {
  playing: boolean;
  backlog: boolean;
  replay: boolean;
  custom1: boolean;
  paused: boolean;
  unsure: boolean;
  completed: boolean;
  retired: boolean;
}

export interface PartialDate {
  raw: string;
  year: number | null;
  month: number | null; // 1-12 or null if 00
  day: number | null;   // 1-31 or null if 00
  precision: 'full' | 'month' | 'year' | 'none';
  sortKey: number;      // YYYYMMDD integer or 0
}

export interface GameEntry {
  id: string;
  rowIndex: number;
  title: string;
  platform: string; // 'Unassigned' if empty
  rawPlatform: string;
  flags: StatusFlags;
  primaryStatus: PrimaryStatus;
  activeFlagNames: string[];
  retiredNotes: string;
  startDate: PartialDate;
  completionDate: PartialDate;
  playthrough: string;
  progressSeconds: number;
  mainStorySeconds: number;
  mainStoryNotes: string;
  mainPlusSidesSeconds: number;
  mainPlusSidesNotes: string;
  completionistSeconds: number;
  completionistNotes: string;
  speedAnySeconds: number;
  speedAnyNotes: string;
  speed100Seconds: number;
  speed100Notes: string;
  coOpSeconds: number;
  multiPlayerSeconds: number;
  effectivePlaytimeSeconds: number;
  generalNotes: string;
  storefront: string;
  reviewScore: number | null; // null when 0 or empty (unrated)
  reviewNotes: string;
  addedAt: string;
  addedTimestamp: number | null;
  updatedAt: string;
  updatedTimestamp: number | null;
  hasAnyNotes: boolean;
  backlogAgeDays: number | null;
  pausedStaleDays: number | null;
}

export interface ParseResult {
  games: GameEntry[];
  warnings: string[];
  detectedColumns: string[];
  referenceTimestamp: number;
}

export interface StatusSummaryItem {
  status: PrimaryStatus;
  count: number;
  rawFlagCount: number;
  totalSeconds: number;
  sharePercent: number;
}

export interface PlatformSummaryItem {
  platform: string;
  totalGames: number;
  completedGames: number;
  retiredGames: number;
  pausedGames: number;
  backlogGames: number;
  totalSeconds: number;
  ratedCount: number;
  averageRating: number | null;
  finishRatePercent: number | null;
}

export interface RatingBucket {
  score: number; // 10, 20, ..., 100
  label: string;
  count: number;
}

export interface YearlyTimelineItem {
  year: number;
  completedCount: number;
  clearedCompletedCount: number;
  completedSeconds: number;
  addedCount: number;
  retiredCount: number;
  clearedCount: number;
  netBacklogDelta: number;
  ratedCount: number;
  averageRating: number | null;
  cumulativeCompleted: number;
}

export interface MonthlyActivityItem {
  month: number; // 1-12
  label: string;
  completedCount: number;
  completedSeconds: number;
  games: GameEntry[];
}

export interface DurationBucket {
  id: string;
  label: string;
  count: number;
  totalSeconds: number;
}

export interface LengthRatingBucket {
  id: string;
  label: string;
  count: number;
  ratedCount: number;
  averageRating: number | null;
  totalSeconds: number;
}

export interface PlaytimeConcentration {
  timedGameCount: number;
  top10SharePercent: number;
  top25SharePercent: number;
  top50SharePercent: number;
  top10Hours: number;
  medianSeconds: number;
  averageSeconds: number;
  marathonGames: GameEntry[];
}

export interface MultiEntryTitleItem {
  title: string;
  entryCount: number;
  hasReplayFlag: boolean;
  platforms: string[];
  totalSeconds: number;
  completedCount: number;
  highestScore: number | null;
  entries: GameEntry[];
}

export interface StorefrontSummaryItem {
  storefront: string;
  totalGames: number;
  completedGames: number;
  retiredGames: number;
  totalSeconds: number;
  finishRatePercent: number | null;
  averageRating: number | null;
}

export interface SeasonalMonthItem {
  month: number; // 1-12
  label: string;
  completedCount: number;
  completedSeconds: number;
}

export interface MonthlyStreakSummary {
  longestStreakMonths: number;
  streakStartLabel: string | null;
  streakEndLabel: string | null;
  bestMonthLabel: string | null;
  bestMonthCount: number;
  bestMonthSeconds: number;
  busiestSeasonLabel: string | null;
  busiestSeasonCount: number;
}

export interface CampaignPaceEntry {
  game: GameEntry;
  calendarDays: number;
  hoursPerDay: number;
}

export interface CampaignPaceSummary {
  timedCampaignCount: number;
  medianDays: number | null;
  averageDays: number | null;
  medianHoursPerDay: number | null;
  fastestMarathons: CampaignPaceEntry[];
  longestSlowBurns: CampaignPaceEntry[];
}

export interface ShelfToStartBucket {
  id: string;
  label: string;
  count: number;
  completedCount: number;
  retiredCount: number;
  finishRatePercent: number | null;
  averageRating: number | null;
}

export interface PlatformEraYear {
  year: number;
  totalCompleted: number;
  topPlatforms: Array<{
    platform: string;
    count: number;
    sharePercent: number;
  }>;
}

export interface AgeBucket {
  id: string;
  label: string;
  count: number;
  games: GameEntry[];
}

export interface PlaystyleBucket {
  label: string;
  count: number;
  totalSeconds: number;
}

export interface LibraryAnalytics {
  totalEntries: number;
  uniqueTitles: number;
  completedCount: number;
  completedPrimaryCount: number;
  activeAlsoCompletedCount: number;
  retiredCount: number;
  playingCount: number;
  pausedCount: number;
  pureBacklogCount: number;
  unsureCount: number;
  completionRatePercent: number;
  totalPlaytimeSeconds: number;
  averageRating: number | null;
  ratedCount: number;
  unratedCount: number;
  statusBreakdown: StatusSummaryItem[];
  platformBreakdown: PlatformSummaryItem[];
  ratingHistogram: RatingBucket[];
  topRatedGames: GameEntry[];
  lengthVsRatingBuckets: LengthRatingBucket[];
  shortGems: GameEntry[];
  longSlogs: GameEntry[];
  playtimeConcentration: PlaytimeConcentration;
  multiEntryTitles: MultiEntryTitleItem[];
  storefrontBreakdown: StorefrontSummaryItem[];
  currentlyPlaying: GameEntry[];
  yearlyTimeline: YearlyTimelineItem[];
  burnRateTimeline: YearlyTimelineItem[];
  availableCompletionYears: number[];
  partialCompletionDateCount: number;
  undatedCompletedCount: number;
  seasonalRhythm: SeasonalMonthItem[];
  monthlyStreak: MonthlyStreakSummary;
  campaignPace: CampaignPaceSummary;
  platformEraTimeline: PlatformEraYear[];
  completionLengthBuckets: DurationBucket[];
  playstyleBreakdown: PlaystyleBucket[];
  backlogAgeBuckets: AgeBucket[];
  unknownBacklogAgeCount: number;
  averageBacklogAgeDays: number | null;
  medianBacklogAgeDays: number | null;
  oldestBacklogGames: GameEntry[];
  shelfToStartBuckets: ShelfToStartBucket[];
  pausedGames: GameEntry[];
  totalPausedSeconds: number;
  retirementDropBuckets: DurationBucket[];
  allPlatforms: string[];
}

export type PoolMode = 'both' | 'backlog' | 'paused';
export type ProgressFilter = 'any' | 'unstarted' | 'under5h' | 'over5h';
export type AgeBias = 'older' | 'neutral' | 'newer';

export interface PickerFilterConfig {
  poolMode: PoolMode;
  platform: string; // 'ALL' or specific platform
  progressFilter: ProgressFilter;
  searchQuery: string;
  excludedIds: string[];
}

export interface PickerWeightConfig {
  pausedBoost: number;   // 1.0 to 4.0
  ageBias: AgeBias;
  ageStrength: number;   // 1.0 to 3.0
  sunkTimeBoost: number; // 1.0 to 3.0
}

export interface WeightedCandidate {
  game: GameEntry;
  weight: number;
  probabilityPercent: number;
}

export interface TournamentMatchup {
  id: string;
  roundIndex: number;
  matchIndex: number;
  left: GameEntry;
  right: GameEntry | null; // null indicates automatic bye
  winner: GameEntry | null;
}

export interface TournamentVoteRecord {
  roundIndex: number;
  matchIndex: number;
  winnerId: string;
}

export interface TournamentState {
  id: string;
  status: 'active' | 'champion';
  bracketSize: number;
  entrants: GameEntry[];
  rounds: TournamentMatchup[][];
  currentRoundIndex: number;
  currentMatchIndex: number;
  history: TournamentVoteRecord[];
  champion: GameEntry | null;
  runnerUp: GameEntry | null;
  championPath: Array<{ roundLabel: string; defeated: GameEntry }>;
}

export interface SavedCsvMeta {
  fileName: string;
  uploadedAt: string;
  rowCount: number;
}

export interface TournamentHistoryEntry {
  id: string;
  date: string;
  winnerId: string;
  winnerTitle: string;
  runnerUpTitle: string | null;
  poolMode: PoolMode;
  entrantCount: number;
}

export interface PickerPreferences {
  shortlistedIds: string[];
  excludedIds: string[];
  poolMode: PoolMode;
  weights: PickerWeightConfig;
  tournamentHistory: TournamentHistoryEntry[];
}

export type AppView =
  | 'overview'
  | 'timelines'
  | 'backlog'
  | 'insights'
  | 'next-game'
  | 'library';

export interface LibraryDrilldownFilter {
  status?: PrimaryStatus | 'ALL';
  platform?: string;
  year?: number | null;
  search?: string;
}

export interface ScatterGamePoint {
  game: GameEntry;
  hours: number;
  score: number;
  quadrant: 'short-gem' | 'masterpiece-epic' | 'quick-bounce' | 'sunk-cost';
}

export interface QualityTimeTier {
  id: string;
  label: string;
  rangeLabel: string;
  gameCount: number;
  totalSeconds: number;
  sharePercent: number;
  colorHex: string;
}

export interface StatusScoreComparisonBucket {
  score: number;
  label: string;
  completedCount: number;
  retiredCount: number;
}

export interface PlaystyleRatingItem {
  label: string;
  count: number;
  ratedCount: number;
  averageRating: number | null;
  totalSeconds: number;
}

export interface CumulativeGrowthPoint {
  year: number;
  completedInYear: number;
  cumulativeCompleted: number;
  hoursInYear: number;
  cumulativeHours: number;
  milestoneNumbers: number[];
}

export interface CompletionMilestoneItem {
  milestoneNumber: number;
  game: GameEntry;
  dateLabel: string;
}

export interface DayOfWeekItem {
  dayIndex: number; // 0 = Mon ... 6 = Sun
  label: string;
  completedCount: number;
  completedSeconds: number;
}

export interface CalendarHeatmapDay {
  dateStr: string; // YYYY-MM-DD
  weekIndex: number; // 0..52
  dayOfWeek: number; // 0 = Mon .. 6 = Sun
  month: number; // 1..12
  count: number;
  totalSeconds: number;
  games: GameEntry[];
}

export interface AddedYearCohort {
  year: number;
  totalAdded: number;
  completed: number;
  retired: number;
  paused: number;
  playing: number;
  backlog: number;
  unsure: number;
  completedPct: number;
  retiredPct: number;
  pausedPct: number;
  playingPct: number;
  backlogPct: number;
  unsurePct: number;
}

export interface ConcurrencyBucket {
  id: string;
  label: string;
  gameCount: number;
  completedCount: number;
  retiredCount: number;
  finishRatePercent: number | null;
  averageRating: number | null;
}

export interface MultitaskingSummary {
  analyzedRunsCount: number;
  medianConcurrent: number | null;
  peakConcurrent: number;
  peakMonthLabel: string | null;
  peakMonthGames: GameEntry[];
  peakMonthTotalGames: number;
  buckets: ConcurrencyBucket[];
}

export interface SocialSpeedrunSummary {
  soloSeconds: number;
  coOpSeconds: number;
  multiPlayerSeconds: number;
  socialSeconds: number;
  soloSharePercent: number;
  socialSharePercent: number;
  topSocialGames: Array<{
    game: GameEntry;
    coOpSeconds: number;
    multiPlayerSeconds: number;
    socialSeconds: number;
  }>;
  speedrunGames: Array<{
    game: GameEntry;
    speedAnySeconds: number;
    speed100Seconds: number;
  }>;
}

export interface YearlyHighlightsItem {
  year: number;
  completedCount: number;
  gotyGames: GameEntry[];
  gotyScore: number | null;
  bossGame: GameEntry | null;
}

export interface NoteKeywordItem {
  word: string;
  count: number;
  source: 'retired' | 'general';
}

export interface NotesMiningSummary {
  gamesWithAnyNotes: number;
  gamesWithGeneralNotes: number;
  gamesWithReviewNotes: number;
  gamesWithRetiredNotes: number;
  noteCoveragePercent: number;
  longestNotesGames: Array<{
    game: GameEntry;
    charCount: number;
    excerpt: string;
  }>;
  retiredKeywords: NoteKeywordItem[];
  generalKeywords: NoteKeywordItem[];
}

export interface DeepAnalytics {
  scatterPoints: ScatterGamePoint[];
  quadrantCounts: {
    shortGems: number;
    masterpieceEpics: number;
    quickBounces: number;
    sunkCosts: number;
  };
  qualityTimeTiers: QualityTimeTier[];
  completedVsRetiredScores: {
    completedAvg: number | null;
    completedRatedCount: number;
    retiredAvg: number | null;
    retiredRatedCount: number;
    buckets: StatusScoreComparisonBucket[];
  };
  playstyleRatings: PlaystyleRatingItem[];
  cumulativeGrowth: CumulativeGrowthPoint[];
  milestones: CompletionMilestoneItem[];
  dayOfWeekBreakdown: DayOfWeekItem[];
  datedFullCompletionCount: number;
  addedYearCohorts: AddedYearCohort[];
  multitasking: MultitaskingSummary;
  socialSpeedrun: SocialSpeedrunSummary;
  yearlyHighlights: YearlyHighlightsItem[];
  notesMining: NotesMiningSummary;
}
