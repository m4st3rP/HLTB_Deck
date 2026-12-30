import { useState } from 'react';
import {
  DeepAnalytics,
  GameEntry,
  LibraryAnalytics,
  LibraryDrilldownFilter,
} from '../types/hltb';
import { RatingsValueSection } from './insights/RatingsValueSection';
import { TimePaceSection } from './insights/TimePaceSection';
import { CohortsHabitsSection } from './insights/CohortsHabitsSection';
import { MilestonesNotesSection } from './insights/MilestonesNotesSection';

interface DeepInsightsViewProps {
  analytics: LibraryAnalytics;
  deep: DeepAnalytics;
  onSelectGame: (game: GameEntry) => void;
  onDrilldownLibrary: (filter: LibraryDrilldownFilter) => void;
}

type InsightsChapter = 'all' | 'ratings' | 'time' | 'cohorts' | 'milestones';

const CHAPTER_TABS: Array<{ id: InsightsChapter; label: string }> = [
  { id: 'all', label: 'All Insights' },
  { id: 'ratings', label: 'Ratings & Value' },
  { id: 'time', label: 'Time & Pace' },
  { id: 'cohorts', label: 'Cohorts & Habits' },
  { id: 'milestones', label: 'Milestones & Notes' },
];

export function DeepInsightsView({
  analytics,
  deep,
  onSelectGame,
  onDrilldownLibrary,
}: DeepInsightsViewProps) {
  const [chapter, setChapter] = useState<InsightsChapter>('all');

  const lovedTier = deep.qualityTimeTiers.find((t) => t.id === 'loved');

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#2D364A] pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F1F5F9]">
            Deep Insights Lab
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B8]">
            Extended telemetry across scores, lifetime growth, concurrency, cohort survival, and personal notes
            {lovedTier && lovedTier.sharePercent > 0 && (
              <>
                <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
                <span className="font-mono text-emerald-400 tabular-nums">
                  {lovedTier.sharePercent}% of playtime in 80+ games
                </span>
              </>
            )}
          </p>
        </div>

        {/* Chapter Filter Bar */}
        <div
          role="tablist"
          aria-label="Deep insights chapters"
          className="inline-flex flex-wrap lg:flex-nowrap shrink-0 bg-[#141822] border border-[#2D364A] p-0.5 self-start lg:self-auto"
        >
          {CHAPTER_TABS.map((tab) => {
            const active = chapter === tab.id;
            return (
              <button
                key={tab.id}
                id={`insights-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="insights-chapter-panel"
                onClick={() => setChapter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#232A3A] text-[#F5A623]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        id="insights-chapter-panel"
        role="tabpanel"
        aria-labelledby={`insights-tab-${chapter}`}
        className="space-y-8"
      >
      {/* Chapter 1: Ratings & Value */}
      {(chapter === 'all' || chapter === 'ratings') && (
        <div className="space-y-4">
          {chapter === 'all' && (
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs uppercase tracking-widest text-[#F5A623]">
                01 // Ratings &amp; Value
              </span>
              <span className="flex-1 h-px bg-[#2D364A]" />
            </div>
          )}
          <RatingsValueSection
            analytics={analytics}
            deep={deep}
            onSelectGame={onSelectGame}
          />
        </div>
      )}

      {/* Chapter 2: Time & Pace */}
      {(chapter === 'all' || chapter === 'time') && (
        <div className="space-y-4">
          {chapter === 'all' && (
            <div className="flex items-center gap-3 pt-2">
              <span className="font-mono text-xs uppercase tracking-widest text-[#F5A623]">
                02 // Time &amp; Pace
              </span>
              <span className="flex-1 h-px bg-[#2D364A]" />
            </div>
          )}
          <TimePaceSection
            analytics={analytics}
            deep={deep}
            onSelectGame={onSelectGame}
          />
        </div>
      )}

      {/* Chapter 3: Cohorts & Habits */}
      {(chapter === 'all' || chapter === 'cohorts') && (
        <div className="space-y-4">
          {chapter === 'all' && (
            <div className="flex items-center gap-3 pt-2">
              <span className="font-mono text-xs uppercase tracking-widest text-[#F5A623]">
                03 // Cohorts &amp; Habits
              </span>
              <span className="flex-1 h-px bg-[#2D364A]" />
            </div>
          )}
          <CohortsHabitsSection
            analytics={analytics}
            deep={deep}
            onSelectGame={onSelectGame}
          />
        </div>
      )}

      {/* Chapter 4: Milestones & Notes */}
      {(chapter === 'all' || chapter === 'milestones') && (
        <div className="space-y-4">
          {chapter === 'all' && (
            <div className="flex items-center gap-3 pt-2">
              <span className="font-mono text-xs uppercase tracking-widest text-[#F5A623]">
                04 // Milestones &amp; Notes
              </span>
              <span className="flex-1 h-px bg-[#2D364A]" />
            </div>
          )}
          <MilestonesNotesSection
            analytics={analytics}
            deep={deep}
            onSelectGame={onSelectGame}
            onDrilldownLibrary={onDrilldownLibrary}
          />
        </div>
      )}
      </div>
    </div>
  );
}
