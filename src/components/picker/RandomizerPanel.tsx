import { Bookmark, Dices, EyeOff } from 'lucide-react';
import {
  AgeBias,
  GameEntry,
  PickerWeightConfig,
  WeightedCandidate,
} from '../../types/hltb';
import { formatDaysAgo, formatDuration } from '../../utils/csvParser';
import { STATUS_COLORS } from '../../utils/statusTheme';

interface RandomizerPanelProps {
  weights: PickerWeightConfig;
  weightedCandidates: WeightedCandidate[];
  isRolling: boolean;
  rollingPreviewTitle: string | null;
  pickedResult: WeightedCandidate | null;
  shortlistedIds: string[];
  onUpdateWeights: (updater: (prev: PickerWeightConfig) => PickerWeightConfig) => void;
  onRoll: () => void;
  onExcludeAndReroll: () => void;
  onToggleShortlist: (gameId: string) => void;
  onToggleExclude: (gameId: string) => void;
  onSelectGame: (game: GameEntry) => void;
}

export function RandomizerPanel({
  weights,
  weightedCandidates,
  isRolling,
  rollingPreviewTitle,
  pickedResult,
  shortlistedIds,
  onUpdateWeights,
  onRoll,
  onExcludeAndReroll,
  onToggleShortlist,
  onToggleExclude,
  onSelectGame,
}: RandomizerPanelProps) {
  return (
    <section
      id="picker-panel-randomizer"
      role="tabpanel"
      aria-labelledby="picker-tab-randomizer"
      className="console-panel p-5 sm:p-6 space-y-6"
    >
      <div>
        <h2 id="randomizer-heading" className="text-xl font-bold text-[#F1F5F9]">
          Weighted Random Selector
        </h2>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Adjust weights below to bias selection odds transparently toward paused games, older
          backlog entries, or games with more hours already invested.
        </p>
      </div>

      {/* Weight Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-[#141822] border border-[#2D364A]">
        <div>
          <div className="flex items-baseline justify-between text-xs mb-1.5">
            <label htmlFor="weight-paused" className="text-[#F1F5F9] font-medium">
              Paused Priority
            </label>
            <span className="font-mono text-[#F5A623] tabular-nums">
              {weights.pausedBoost.toFixed(1)}x
            </span>
          </div>
          <input
            id="weight-paused"
            type="range"
            min="1"
            max="4"
            step="0.5"
            value={weights.pausedBoost}
            onChange={(e) =>
              onUpdateWeights((prev) => ({
                ...prev,
                pausedBoost: Number(e.target.value),
              }))
            }
            className="w-full accent-[#F5A623]"
          />
          <div className="mt-1 text-[11px] text-[#64748B]">
            Higher favors resuming paused games
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between text-xs mb-1.5">
            <label htmlFor="weight-age-bias" className="text-[#F1F5F9] font-medium">
              Backlog Age Bias
            </label>
            <span className="font-mono text-[#F5A623] tabular-nums">
              {weights.ageBias === 'neutral' ? 'Off' : `${weights.ageStrength.toFixed(1)}x`}
            </span>
          </div>
          <select
            id="weight-age-bias"
            value={weights.ageBias}
            onChange={(e) =>
              onUpdateWeights((prev) => ({
                ...prev,
                ageBias: e.target.value as AgeBias,
              }))
            }
            className="w-full px-2.5 py-1 text-xs bg-[#11141B] border border-[#2D364A] text-[#F1F5F9] mb-1.5"
          >
            <option value="older">Favor Oldest Backlog</option>
            <option value="neutral">Neutral (Equal Age)</option>
            <option value="newer">Favor Recently Added</option>
          </select>
          {weights.ageBias !== 'neutral' && (
            <input
              aria-label="Age bias strength"
              type="range"
              min="1"
              max="3"
              step="0.5"
              value={weights.ageStrength}
              onChange={(e) =>
                onUpdateWeights((prev) => ({
                  ...prev,
                  ageStrength: Number(e.target.value),
                }))
              }
              className="w-full accent-[#F5A623]"
            />
          )}
        </div>

        <div>
          <div className="flex items-baseline justify-between text-xs mb-1.5">
            <label htmlFor="weight-sunk" className="text-[#F1F5F9] font-medium">
              Sunk-Time Boost
            </label>
            <span className="font-mono text-[#F5A623] tabular-nums">
              {weights.sunkTimeBoost.toFixed(1)}x
            </span>
          </div>
          <input
            id="weight-sunk"
            type="range"
            min="1"
            max="3"
            step="0.5"
            value={weights.sunkTimeBoost}
            onChange={(e) =>
              onUpdateWeights((prev) => ({
                ...prev,
                sunkTimeBoost: Number(e.target.value),
              }))
            }
            className="w-full accent-[#F5A623]"
          />
          <div className="mt-1 text-[11px] text-[#64748B]">
            Higher favors games with more hours logged
          </div>
        </div>
      </div>

      {/* Roll Action & Result Display */}
      <div className="console-scanband p-6 bg-[#141822] border border-[#2D364A] text-center space-y-4">
        {isRolling ? (
          <div className="py-4" role="status" aria-live="polite">
            <div className="text-xs text-[#F5A623] font-mono">Selecting Cartridge...</div>
            <div className="mt-2 font-display text-2xl font-bold text-[#F1F5F9] truncate">
              {rollingPreviewTitle}
            </div>
          </div>
        ) : pickedResult ? (
          <div className="text-left space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-[#F5A623]">Selected Next Game</span>
              <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                Roll odds: {pickedResult.probabilityPercent}% out of {weightedCandidates.length}{' '}
                games
              </span>
            </div>

            <h3 className="text-2xl font-bold text-[#F1F5F9]">{pickedResult.game.title}</h3>

            <div className="text-xs text-[#94A3B8]">
              <span className={STATUS_COLORS[pickedResult.game.primaryStatus].text}>
                {pickedResult.game.primaryStatus}
              </span>
              <span aria-hidden="true" className="mx-2 text-[#475569]">
                ·
              </span>
              <span>{pickedResult.game.platform}</span>
              <span aria-hidden="true" className="mx-2 text-[#475569]">
                ·
              </span>
              <span className="font-mono tabular-nums text-[#F1F5F9]">
                {pickedResult.game.effectivePlaytimeSeconds > 0
                  ? `${formatDuration(pickedResult.game.effectivePlaytimeSeconds)} played`
                  : 'Unstarted'}
              </span>
              <span aria-hidden="true" className="mx-2 text-[#475569]">
                ·
              </span>
              <span className="font-mono tabular-nums">
                Added {formatDaysAgo(pickedResult.game.backlogAgeDays)} ago
              </span>
            </div>

            {pickedResult.game.generalNotes && (
              <p className="pt-3 border-t border-[#2D364A] text-xs text-[#CBD5E1] whitespace-pre-wrap">
                {pickedResult.game.generalNotes}
              </p>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onRoll}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#11141B] bg-[#F5A623] hover:bg-[#FBBF49] cursor-pointer"
              >
                <Dices className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Roll Again</span>
              </button>

              <button
                type="button"
                onClick={onExcludeAndReroll}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-rose-300 bg-[#1A1F2B] border border-rose-500/40 hover:border-rose-400 cursor-pointer"
              >
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Exclude &amp; Reroll</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleShortlist(pickedResult.game.id)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#F1F5F9] bg-[#1A1F2B] border border-[#2D364A] hover:border-[#F5A623]/60 cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {shortlistedIds.includes(pickedResult.game.id)
                    ? 'Pinned in Shortlist'
                    : 'Pin to Shortlist'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSelectGame(pickedResult.game)}
                className="px-3.5 py-2 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
              >
                Inspect
              </button>
            </div>
          </div>
        ) : (
          <div className="py-3 space-y-3">
            <p className="text-sm text-[#94A3B8]">
              {weightedCandidates.length > 0
                ? `Ready to roll across ${weightedCandidates.length} weighted candidates.`
                : 'No eligible games match your current filters.'}
            </p>
            <button
              type="button"
              disabled={weightedCandidates.length === 0}
              onClick={onRoll}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#11141B] bg-[#F5A623] hover:bg-[#FBBF49] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <Dices className="w-4 h-4" aria-hidden="true" />
              <span>Pick Random Game</span>
            </button>
          </div>
        )}
      </div>

      {/* Top Weighted Odds Preview */}
      {weightedCandidates.length > 0 && (
        <div>
          <div className="flex items-baseline justify-between mb-2.5">
            <h3 className="text-xs font-bold text-[#94A3B8]">
              Highest-Odds Candidates (Top 10 of {weightedCandidates.length})
            </h3>
            <span className="font-mono text-[11px] text-[#64748B]">
              Updated live as sliders move
            </span>
          </div>
          <div className="divide-y divide-[#2D364A]/70 bg-[#141822] border border-[#2D364A]">
            {weightedCandidates.slice(0, 10).map((item) => (
              <div
                key={item.game.id}
                className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
              >
                <button
                  type="button"
                  onClick={() => onSelectGame(item.game)}
                  className="text-left min-w-0 flex-1 hover:text-[#F5A623] transition-colors cursor-pointer"
                >
                  <div className="font-medium text-[#F1F5F9] truncate">{item.game.title}</div>
                  <div className="text-[11px] text-[#94A3B8]">
                    <span className={STATUS_COLORS[item.game.primaryStatus].text}>
                      {item.game.primaryStatus}
                    </span>
                    <span aria-hidden="true" className="mx-1.5 text-[#475569]">
                      ·
                    </span>
                    <span>{item.game.platform}</span>
                    {item.game.effectivePlaytimeSeconds > 0 && (
                      <>
                        <span aria-hidden="true" className="mx-1.5 text-[#475569]">
                          ·
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatDuration(item.game.effectivePlaytimeSeconds, true)}
                        </span>
                      </>
                    )}
                  </div>
                </button>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono font-semibold text-[#F5A623] tabular-nums">
                    {item.probabilityPercent}%
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleExclude(item.game.id)}
                    aria-label={`Exclude ${item.game.title}`}
                    className="p-1 text-[#64748B] hover:text-rose-400 cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
