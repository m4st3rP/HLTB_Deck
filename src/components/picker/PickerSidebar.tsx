import { X } from 'lucide-react';
import { GameEntry, TournamentHistoryEntry } from '../../types/hltb';

interface PickerSidebarProps {
  shortlistedGames: GameEntry[];
  tournamentHistory: TournamentHistoryEntry[];
  excludedGames: GameEntry[];
  onSelectGame: (game: GameEntry) => void;
  onToggleShortlist: (gameId: string) => void;
  onToggleExclude: (gameId: string) => void;
  onRestoreAllExcluded: () => void;
}

export function PickerSidebar({
  shortlistedGames,
  tournamentHistory,
  excludedGames,
  onSelectGame,
  onToggleShortlist,
  onToggleExclude,
  onRestoreAllExcluded,
}: PickerSidebarProps) {
  return (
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
            Pin tournament champions or randomizer hits here to keep a focused play-next queue saved
            in your browser.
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
                  onClick={() => onToggleShortlist(g.id)}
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
      {tournamentHistory.length > 0 && (
        <section className="console-panel p-5">
          <h2 className="text-base font-bold text-[#F1F5F9] mb-3">Recent Tournament Winners</h2>
          <div className="divide-y divide-[#2D364A]/70">
            {tournamentHistory.slice(0, 5).map((entry) => (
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
              onClick={onRestoreAllExcluded}
              className="text-xs text-[#F5A623] hover:text-[#FBBF49] cursor-pointer"
            >
              Restore All
            </button>
          )}
        </div>

        {excludedGames.length === 0 ? (
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            Hide unreleased games or titles you are not in the mood for without editing your HLTB
            CSV.
          </p>
        ) : (
          <div className="divide-y divide-[#2D364A]/70 max-h-56 overflow-y-auto">
            {excludedGames.map((g) => (
              <div key={g.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                <span className="text-[#94A3B8] truncate">{g.title}</span>
                <button
                  type="button"
                  onClick={() => onToggleExclude(g.id)}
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
  );
}
