import { useMemo, useState } from 'react';
import { GameEntry, ScatterGamePoint } from '../../types/hltb';
import { formatDuration } from '../../utils/csvParser';
import { STATUS_COLORS } from '../../utils/statusTheme';

interface ScatterPlotChartProps {
  points: ScatterGamePoint[];
  onSelectGame: (game: GameEntry) => void;
}

const X_TICKS = [1, 5, 15, 50, 150, 500, 1000, 2000];
const Y_TICKS = [0, 20, 40, 60, 80, 100];

export function ScatterPlotChart({ points, onSelectGame }: ScatterPlotChartProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Completed' | 'Retired'>('ALL');
  const [hovered, setHovered] = useState<ScatterGamePoint | null>(null);

  const visiblePoints = useMemo(() => {
    if (statusFilter === 'ALL') return points;
    if (statusFilter === 'Completed') return points.filter((p) => p.game.flags.completed);
    return points.filter((p) => p.game.primaryStatus === 'Retired');
  }, [points, statusFilter]);

  const filteredQuadrantCounts = useMemo(() => {
    const counts = {
      shortGems: 0,
      masterpieceEpics: 0,
      quickBounces: 0,
      sunkCosts: 0,
    };
    for (const pt of visiblePoints) {
      if (pt.quadrant === 'short-gem') counts.shortGems += 1;
      else if (pt.quadrant === 'masterpiece-epic') counts.masterpieceEpics += 1;
      else if (pt.quadrant === 'quick-bounce') counts.quickBounces += 1;
      else counts.sunkCosts += 1;
    }
    return counts;
  }, [visiblePoints]);

  const width = 920;
  const height = 310;
  const pad = { top: 24, right: 24, bottom: 38, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxHours = Math.max(100, ...points.map((p) => p.hours));
  const maxDomain = Math.max(500, maxHours * 1.15);
  const minLog = Math.log10(0.5);
  const maxLog = Math.log10(maxDomain);

  const xScale = (hours: number) => {
    const clamped = Math.max(0.5, hours);
    const t = (Math.log10(clamped) - minLog) / (maxLog - minLog);
    return pad.left + Math.max(0, Math.min(1, t)) * plotW;
  };

  const yScale = (score: number) => {
    const t = Math.max(0, Math.min(100, score)) / 100;
    return pad.top + plotH - t * plotH;
  };

  // Apply deterministic micro-offset when multiple points share identical pixel coordinates
  const positionedPoints = useMemo(() => {
    const cellCounts = new Map<string, number>();
    return visiblePoints.map((pt) => {
      const baseCx = xScale(pt.hours);
      const baseCy = yScale(pt.score);
      const key = `${Math.round(baseCx)}:${Math.round(baseCy)}`;
      const dupIdx = cellCounts.get(key) ?? 0;
      cellCounts.set(key, dupIdx + 1);

      let cx = baseCx;
      let cy = baseCy;
      if (dupIdx > 0) {
        const angle = dupIdx * 2.39996; // Golden angle in radians
        const radius = Math.min(12, 3.2 + Math.sqrt(dupIdx) * 2.2);
        cx = Math.max(pad.left + 4, Math.min(width - pad.right - 4, baseCx + Math.cos(angle) * radius));
        cy = Math.max(pad.top + 4, Math.min(height - pad.bottom - 4, baseCy + Math.sin(angle) * radius));
      }
      return { pt, cx, cy };
    });
  }, [visiblePoints, minLog, maxLog, pad.left, pad.right, pad.top, pad.bottom, plotW, plotH]);

  const splitX = xScale(15);
  const splitY = yScale(70);

  return (
    <section aria-labelledby="scatter-heading" className="console-panel p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="scatter-heading" className="text-lg font-bold text-[#F1F5F9]">
            Playtime vs. Review Score Scatter Plot
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Log-scale hours against review score ({visiblePoints.length} rated &amp; timed games).
            Click or focus any dot to inspect.
          </p>
        </div>

        <div className="inline-flex bg-[#11141B] border border-[#2D364A] p-0.5">
          {(
            [
              { id: 'ALL', label: 'All Rated' },
              { id: 'Completed', label: 'Completed' },
              { id: 'Retired', label: 'Retired' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === opt.id
                  ? 'bg-[#232A3A] text-[#F5A623]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {points.length === 0 ? (
        <p className="text-xs text-[#94A3B8]">
          No games with both logged playtime and a non-zero review score were found in this CSV.
        </p>
      ) : (
        <>
          {/* Quadrant Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono tabular-nums">
            <div className="px-3 py-2 bg-[#141822] border border-[#2D364A] flex items-center justify-between gap-2">
              <span className="text-emerald-400 truncate">Short Gems</span>
              <span className="text-[#F1F5F9] font-semibold shrink-0">
                {filteredQuadrantCounts.shortGems}
              </span>
            </div>
            <div className="px-3 py-2 bg-[#141822] border border-[#2D364A] flex items-center justify-between gap-2">
              <span className="text-sky-400 truncate">Masterpiece Epics</span>
              <span className="text-[#F1F5F9] font-semibold shrink-0">
                {filteredQuadrantCounts.masterpieceEpics}
              </span>
            </div>
            <div className="px-3 py-2 bg-[#141822] border border-[#2D364A] flex items-center justify-between gap-2">
              <span className="text-[#94A3B8] truncate">Quick Bounces</span>
              <span className="text-[#F1F5F9] font-semibold shrink-0">
                {filteredQuadrantCounts.quickBounces}
              </span>
            </div>
            <div className="px-3 py-2 bg-[#141822] border border-[#2D364A] flex items-center justify-between gap-2">
              <span className="text-rose-400 truncate">Sunk-Cost Traps</span>
              <span className="text-[#F1F5F9] font-semibold shrink-0">
                {filteredQuadrantCounts.sunkCosts}
              </span>
            </div>
          </div>

          <div className="bg-[#11141B] border border-[#2D364A] p-2 sm:p-3 overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full min-w-[540px] h-auto block"
              role="group"
              aria-label="Playtime versus review score scatter plot"
            >
              {/* Horizontal gridlines */}
              {Y_TICKS.map((yVal) => {
                const y = yScale(yVal);
                return (
                  <g key={yVal}>
                    <line
                      x1={pad.left}
                      y1={y}
                      x2={width - pad.right}
                      y2={y}
                      stroke="#1F2636"
                      strokeWidth="1"
                    />
                    <text
                      x={pad.left - 8}
                      y={y + 3}
                      textAnchor="end"
                      fill="#64748B"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {yVal}
                    </text>
                  </g>
                );
              })}

              {/* Vertical log gridlines */}
              {X_TICKS.filter((t) => t <= maxDomain).map((xVal) => {
                const x = xScale(xVal);
                return (
                  <g key={xVal}>
                    <line
                      x1={x}
                      y1={pad.top}
                      x2={x}
                      y2={height - pad.bottom}
                      stroke="#1F2636"
                      strokeWidth="1"
                    />
                    <text
                      x={x}
                      y={height - pad.bottom + 16}
                      textAnchor="middle"
                      fill="#64748B"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {xVal}h
                    </text>
                  </g>
                );
              })}

              {/* Quadrant Dividers (15h & 70 score) */}
              <line
                x1={splitX}
                y1={pad.top}
                x2={splitX}
                y2={height - pad.bottom}
                stroke="#3E4B66"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <line
                x1={pad.left}
                y1={splitY}
                x2={width - pad.right}
                y2={splitY}
                stroke="#3E4B66"
                strokeDasharray="4 4"
                strokeWidth="1"
              />

              {/* Subtle Quadrant Labels */}
              <text
                x={pad.left + 8}
                y={pad.top + 14}
                fill="#22C55E"
                opacity="0.7"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                SHORT GEMS
              </text>
              <text
                x={width - pad.right - 8}
                y={pad.top + 14}
                textAnchor="end"
                fill="#38BDF8"
                opacity="0.7"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                MASTERPIECE EPICS
              </text>
              <text
                x={pad.left + 8}
                y={height - pad.bottom - 8}
                fill="#64748B"
                opacity="0.8"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                QUICK BOUNCES
              </text>
              <text
                x={width - pad.right - 8}
                y={height - pad.bottom - 8}
                textAnchor="end"
                fill="#F43F5E"
                opacity="0.75"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                SUNK-COST TRAPS
              </text>

              {/* Axis Labels */}
              <text
                x={pad.left + plotW / 2}
                y={height - 4}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                Playtime (log scale)
              </text>

              {/* Data Dots */}
              {positionedPoints.map(({ pt, cx, cy }) => {
                const isHovered = hovered?.game.id === pt.game.id;
                const fill = STATUS_COLORS[pt.game.primaryStatus].hex;

                return (
                  <circle
                    key={pt.game.id}
                    cx={cx}
                    cy={cy}
                    r={isHovered ? 6.5 : 4.2}
                    fill={fill}
                    fillOpacity={isHovered ? 1 : 0.78}
                    stroke={isHovered ? '#F1F5F9' : '#11141B'}
                    strokeWidth={isHovered ? 1.8 : 0.8}
                    tabIndex={0}
                    role="button"
                    aria-label={`${pt.game.title} (${pt.game.platform}), ${pt.hours} hours, score ${pt.score} out of 100`}
                    className="cursor-pointer transition-all focus:outline-none"
                    onMouseEnter={() => setHovered(pt)}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => setHovered(pt)}
                    onBlur={() => setHovered(null)}
                    onClick={() => onSelectGame(pt.game)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectGame(pt.game);
                      }
                    }}
                  >
                    <title>
                      {pt.game.title} ({pt.game.platform}) — {pt.hours}h · {pt.score}/100
                    </title>
                  </circle>
                );
              })}
            </svg>
          </div>

          {/* Live Readout Bar */}
          <div className="px-3.5 py-2.5 bg-[#141822] border border-[#2D364A] flex flex-wrap items-center justify-between gap-2 text-xs min-h-[40px]">
            {hovered ? (
              <>
                <div className="font-medium text-[#F1F5F9] truncate">
                  {hovered.game.title}{' '}
                  <span className="text-[#94A3B8] font-normal">({hovered.game.platform})</span>
                </div>
                <div className="font-mono text-[#94A3B8] tabular-nums shrink-0">
                  <span className={STATUS_COLORS[hovered.game.primaryStatus].text}>
                    {hovered.game.primaryStatus}
                  </span>
                  <span aria-hidden="true" className="mx-2 text-[#475569]">
                    ·
                  </span>
                  <span className="text-[#F1F5F9]">
                    {formatDuration(hovered.game.effectivePlaytimeSeconds)}
                  </span>
                  <span aria-hidden="true" className="mx-2 text-[#475569]">
                    ·
                  </span>
                  <span className="text-[#F5A623] font-semibold">{hovered.score}/100</span>
                </div>
              </>
            ) : (
              <span className="text-[#64748B]">
                Hover or focus a dot to inspect its score and playtime, or activate to open full
                notes.
              </span>
            )}
          </div>
        </>
      )}
    </section>
  );
}
