import { useEffect } from 'react';
import { Bookmark, EyeOff, X } from 'lucide-react';
import { GameEntry } from '../types/hltb';
import {
  formatDaysAgo,
  formatDuration,
  formatPartialDate,
} from '../utils/csvParser';
import { STATUS_COLORS } from '../utils/statusTheme';

interface GameInspectorDrawerProps {
  game: GameEntry | null;
  isShortlisted: boolean;
  isExcluded: boolean;
  onClose: () => void;
  onToggleShortlist: (gameId: string) => void;
  onToggleExclude: (gameId: string) => void;
}

export function GameInspectorDrawer({
  game,
  isShortlisted,
  isExcluded,
  onClose,
  onToggleShortlist,
  onToggleExclude,
}: GameInspectorDrawerProps) {
  useEffect(() => {
    if (!game) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [game, onClose]);

  if (!game) return null;

  const statusTheme = STATUS_COLORS[game.primaryStatus];
  const isDecisionEligible =
    game.primaryStatus === 'Backlog' || game.primaryStatus === 'Paused';

  const timeCategories = [
    { label: 'Total Progress', seconds: game.progressSeconds, notes: '' },
    { label: 'Main Story', seconds: game.mainStorySeconds, notes: game.mainStoryNotes },
    { label: 'Main + Sides', seconds: game.mainPlusSidesSeconds, notes: game.mainPlusSidesNotes },
    { label: 'Completionist', seconds: game.completionistSeconds, notes: game.completionistNotes },
    { label: 'Co-Op', seconds: game.coOpSeconds, notes: '' },
    { label: 'Multi-Player', seconds: game.multiPlayerSeconds, notes: '' },
    { label: 'Speedrun Any%', seconds: game.speedAnySeconds, notes: game.speedAnyNotes },
    { label: 'Speedrun 100%', seconds: game.speed100Seconds, notes: game.speed100Notes },
  ].filter((c) => c.seconds > 0 || c.notes);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspector-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl h-full bg-[#141822] border-l border-[#2D364A] flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-[#2D364A] flex items-start justify-between gap-4 bg-[#1A1F2B]">
          <div className="min-w-0">
            <div className="text-xs text-[#94A3B8]">
              <span className={`font-semibold ${statusTheme.text}`}>
                {game.primaryStatus}
              </span>
              <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
              <span>{game.platform}</span>
              {game.playthrough && (
                <>
                  <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
                  <span>{game.playthrough}</span>
                </>
              )}
            </div>
            <h2
              id="inspector-title"
              className="mt-1.5 text-xl font-bold text-[#F1F5F9] leading-snug"
            >
              {game.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close game details"
            className="p-2 text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#232A3A] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F5A623]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Quick Metrics Row */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 bg-[#1A1F2B] border border-[#2D364A]">
              <div className="text-[11px] text-[#94A3B8]">Playtime</div>
              <div className="mt-1 font-mono text-base font-semibold text-[#F1F5F9] tabular-nums">
                {formatDuration(game.effectivePlaytimeSeconds)}
              </div>
            </div>
            <div className="p-3 bg-[#1A1F2B] border border-[#2D364A]">
              <div className="text-[11px] text-[#94A3B8]">Review Score</div>
              <div className="mt-1 font-mono text-base font-semibold text-[#F1F5F9] tabular-nums">
                {game.reviewScore !== null ? `${game.reviewScore}/100` : 'Unrated'}
              </div>
            </div>
            <div className="p-3 bg-[#1A1F2B] border border-[#2D364A]">
              <div className="text-[11px] text-[#94A3B8]">
                {game.primaryStatus === 'Paused' ? 'On Hold' : 'Tracked Age'}
              </div>
              <div className="mt-1 font-mono text-base font-semibold text-[#F1F5F9] tabular-nums">
                {game.primaryStatus === 'Paused'
                  ? formatDaysAgo(game.pausedStaleDays)
                  : formatDaysAgo(game.backlogAgeDays)}
              </div>
            </div>
          </div>

          {/* Picker Controls for Backlog / Paused */}
          {isDecisionEligible && (
            <div className="flex flex-wrap items-center gap-2.5 pb-4 border-b border-[#2D364A]">
              <button
                type="button"
                onClick={() => onToggleShortlist(game.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                  isShortlisted
                    ? 'bg-[#F5A623] text-[#11141B] border-[#F5A623]'
                    : 'bg-[#1A1F2B] text-[#F1F5F9] border-[#2D364A] hover:border-[#F5A623]/60'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isShortlisted ? 'Pinned in Shortlist' : 'Pin to Shortlist'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleExclude(game.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                  isExcluded
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/60'
                    : 'bg-[#1A1F2B] text-[#94A3B8] border-[#2D364A] hover:text-[#F1F5F9]'
                }`}
              >
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isExcluded ? 'Excluded from Picker' : 'Exclude from Picker'}</span>
              </button>
            </div>
          )}

          {/* Raw Flags & Dates */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold tracking-wide text-[#94A3B8]">
              Record Metadata
            </h3>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs bg-[#1A1F2B] border border-[#2D364A] p-4">
              <div>
                <dt className="text-[#64748B]">Raw HLTB Flags</dt>
                <dd className="mt-0.5 text-[#F1F5F9]">
                  {game.activeFlagNames.join(' · ') || 'None'}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Storefront</dt>
                <dd className="mt-0.5 text-[#F1F5F9]">{game.storefront || '—'}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Start Date</dt>
                <dd className="mt-0.5 font-mono text-[#F1F5F9] tabular-nums">
                  {formatPartialDate(game.startDate)}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Completion Date</dt>
                <dd className="mt-0.5 font-mono text-[#F1F5F9] tabular-nums">
                  {formatPartialDate(game.completionDate)}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Added to HLTB</dt>
                <dd className="mt-0.5 font-mono text-[#94A3B8] tabular-nums">
                  {game.addedAt || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Last Updated</dt>
                <dd className="mt-0.5 font-mono text-[#94A3B8] tabular-nums">
                  {game.updatedAt || '—'}
                </dd>
              </div>
            </dl>
          </section>

          {/* Logged Time Categories */}
          {timeCategories.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-xs font-bold tracking-wide text-[#94A3B8]">
                Logged Playtime Breakdown
              </h3>
              <div className="divide-y divide-[#2D364A] bg-[#1A1F2B] border border-[#2D364A]">
                {timeCategories.map((cat) => (
                  <div key={cat.label} className="p-3.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-[#F1F5F9]">{cat.label}</span>
                      <span className="font-mono text-[#F5A623] tabular-nums">
                        {formatDuration(cat.seconds)}
                      </span>
                    </div>
                    {cat.notes && (
                      <p className="mt-1.5 text-xs text-[#94A3B8] whitespace-pre-wrap leading-relaxed">
                        {cat.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Notes Sections */}
          {game.generalNotes && (
            <section className="space-y-2">
              <h3 className="text-xs font-bold tracking-wide text-[#94A3B8]">
                General Notes
              </h3>
              <div className="p-4 bg-[#1A1F2B] border border-[#2D364A] text-sm text-[#E2E8F0] whitespace-pre-wrap leading-relaxed font-sans">
                {game.generalNotes}
              </div>
            </section>
          )}

          {game.reviewNotes && (
            <section className="space-y-2">
              <h3 className="text-xs font-bold tracking-wide text-[#94A3B8]">
                Review Notes
              </h3>
              <div className="p-4 bg-[#1A1F2B] border border-[#2D364A] text-sm text-[#E2E8F0] whitespace-pre-wrap leading-relaxed">
                {game.reviewNotes}
              </div>
            </section>
          )}

          {game.retiredNotes && (
            <section className="space-y-2">
              <h3 className="text-xs font-bold tracking-wide text-rose-400">
                Retired Notes
              </h3>
              <div className="p-4 bg-[#1A1F2B] border border-rose-500/40 text-sm text-[#E2E8F0] whitespace-pre-wrap leading-relaxed">
                {game.retiredNotes}
              </div>
            </section>
          )}

          {!game.hasAnyNotes && (
            <div className="p-4 bg-[#1A1F2B] border border-[#2D364A] text-xs text-[#64748B]">
              No general, review, category, or retirement notes recorded for this entry.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
