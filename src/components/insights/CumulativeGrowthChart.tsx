import { useState } from 'react';
import { CumulativeGrowthPoint } from '../../types/hltb';

interface CumulativeGrowthChartProps {
  points: CumulativeGrowthPoint[];
}

export function CumulativeGrowthChart({ points }: CumulativeGrowthChartProps) {
  const [mode, setMode] = useState<'games' | 'hours'>('games');
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);

  const width = 920;
  const height = 250;
  const pad = { top: 22, right: 24, bottom: 32, left: 54 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = Math.max(
    1,
    ...points.map((p) => (mode === 'games' ? p.cumulativeCompleted : p.cumulativeHours))
  );

  const xForIndex = (idx: number) => {
    if (points.length <= 1) return pad.left + plotW / 2;
    return pad.left + (idx / (points.length - 1)) * plotW;
  };

  const yForValue = (val: number) => {
    return pad.top + plotH - (val / maxVal) * plotH;
  };

  const coords = points.map((p, idx) => {
    const val = mode === 'games' ? p.cumulativeCompleted : p.cumulativeHours;
    return {
      point: p,
      val,
      x: xForIndex(idx),
      y: yForValue(val),
    };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`
      : '';

  const hoveredItem =
    coords.find((c) => c.point.year === hoveredYear) ?? coords[coords.length - 1] ?? null;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxVal * t));

  return (
    <section aria-labelledby="growth-heading" className="console-panel p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="growth-heading" className="text-lg font-bold text-[#F1F5F9]">
            Cumulative Lifetime Growth Curve
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Running total across dated completions with milestone years highlighted
          </p>
        </div>

        <div className="inline-flex bg-[#11141B] border border-[#2D364A] p-0.5">
          <button
            type="button"
            onClick={() => setMode('games')}
            className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'games'
                ? 'bg-[#232A3A] text-[#F5A623]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            Cumulative Games
          </button>
          <button
            type="button"
            onClick={() => setMode('hours')}
            className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'hours'
                ? 'bg-[#232A3A] text-[#F5A623]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            Cumulative Hours
          </button>
        </div>
      </div>

      {points.length === 0 ? (
        <p className="text-xs text-[#94A3B8]">
          No dated completions available to plot a lifetime growth curve.
        </p>
      ) : (
        <>
          <div className="bg-[#11141B] border border-[#2D364A] p-2 sm:p-3 overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full min-w-[520px] h-auto block"
              role="group"
              aria-label="Cumulative lifetime growth chart"
            >
              <defs>
                <linearGradient id="hltbGrowthFill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={mode === 'games' ? '#F5A623' : '#38BDF8'}
                    stopOpacity="0.32"
                  />
                  <stop
                    offset="100%"
                    stopColor={mode === 'games' ? '#F5A623' : '#38BDF8'}
                    stopOpacity="0.02"
                  />
                </linearGradient>
              </defs>

              {yTicks.map((tick, idx) => {
                const y = yForValue(tick);
                return (
                  <g key={`${tick}-${idx}`}>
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
                      {mode === 'hours' ? `${tick.toLocaleString()}h` : tick.toLocaleString()}
                    </text>
                  </g>
                );
              })}

              {coords.length >= 2 && <path d={areaPath} fill="url(#hltbGrowthFill)" />}
              {coords.length >= 2 && (
                <path
                  d={linePath}
                  fill="none"
                  stroke={mode === 'games' ? '#F5A623' : '#38BDF8'}
                  strokeWidth="2.5"
                />
              )}

              {coords.map((c, idx) => {
                const hasMilestone = c.point.milestoneNumbers.length > 0;
                const isHovered = hoveredItem?.point.year === c.point.year;
                const showYearLabel =
                  points.length <= 12 ||
                  idx === 0 ||
                  idx === points.length - 1 ||
                  idx % Math.ceil(points.length / 10) === 0;

                return (
                  <g
                    key={c.point.year}
                    tabIndex={0}
                    role="button"
                    aria-label={`${c.point.year}: ${c.point.cumulativeCompleted} games beaten, ${c.point.cumulativeHours} cumulative hours`}
                    onMouseEnter={() => setHoveredYear(c.point.year)}
                    onMouseLeave={() => setHoveredYear(null)}
                    onFocus={() => setHoveredYear(c.point.year)}
                    onBlur={() => setHoveredYear(null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setHoveredYear(c.point.year);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={isHovered ? 6 : hasMilestone ? 4.8 : 3.4}
                      fill={
                        hasMilestone
                          ? '#22C55E'
                          : mode === 'games'
                            ? '#F5A623'
                            : '#38BDF8'
                      }
                      stroke="#11141B"
                      strokeWidth="1.5"
                    />
                    {showYearLabel && (
                      <text
                        x={c.x}
                        y={height - 10}
                        textAnchor="middle"
                        fill={isHovered ? '#F5A623' : '#94A3B8'}
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {c.point.year}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {hoveredItem && (
            <div className="px-3.5 py-2.5 bg-[#141822] border border-[#2D364A] flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
              <span className="text-[#F1F5F9] font-semibold">
                Through {hoveredItem.point.year}:{' '}
                <span className="text-[#F5A623]">
                  {hoveredItem.point.cumulativeCompleted.toLocaleString()} beaten
                </span>{' '}
                ·{' '}
                <span className="text-sky-400">
                  {hoveredItem.point.cumulativeHours.toLocaleString()}h total
                </span>
              </span>
              <span className="text-[#94A3B8]">
                +{hoveredItem.point.completedInYear} games (+{hoveredItem.point.hoursInYear}h) in{' '}
                {hoveredItem.point.year}
                {hoveredItem.point.milestoneNumbers.length > 0 && (
                  <span className="text-emerald-400 ml-2">
                    · Milestones: #{hoveredItem.point.milestoneNumbers.join(', #')}
                  </span>
                )}
              </span>
            </div>
          )}
        </>
      )}
    </section>
  );
}
