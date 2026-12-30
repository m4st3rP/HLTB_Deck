import { useMemo, useState } from 'react';
import { CalendarHeatmapDay, DayOfWeekItem, GameEntry } from '../../types/hltb';
import { computeYearCalendarHeatmap } from '../../utils/deepAnalytics';
import { formatDuration, formatHoursDecimal } from '../../utils/csvParser';

interface CompletionHeatmapProps {
  games: GameEntry[];
  year: number;
  dayOfWeekBreakdown: DayOfWeekItem[];
  datedFullCompletionCount: number;
  onSelectGame: (game: GameEntry) => void;
}

const MONTH_SHORT = [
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

export function CompletionHeatmap({
  games,
  year,
  dayOfWeekBreakdown,
  datedFullCompletionCount,
  onSelectGame,
}: CompletionHeatmapProps) {
  const [selectedDay, setSelectedDay] = useState<CalendarHeatmapDay | null>(null);

  const heatmap = useMemo(() => computeYearCalendarHeatmap(games, year), [games, year]);

  const maxWeek = Math.max(52, ...heatmap.days.map((d) => d.weekIndex));
  const cellSize = 11;
  const gap = 3;
  const step = cellSize + gap;
  const leftPad = 28;
  const topPad = 18;
  const svgW = leftPad + (maxWeek + 1) * step + 6;
  const svgH = topPad + 7 * step + 6;

  // Month label positions (first week a month appears)
  const monthMarkers = useMemo(() => {
    const seen = new Set<number>();
    const out: Array<{ month: number; weekIndex: number }> = [];
    for (const d of heatmap.days) {
      if (!seen.has(d.month)) {
        seen.add(d.month);
        out.push({ month: d.month, weekIndex: d.weekIndex });
      }
    }
    return out;
  }, [heatmap.days]);

  const maxDowCount = Math.max(1, ...dayOfWeekBreakdown.map((d) => d.completedCount));
  const weekendCount =
    (dayOfWeekBreakdown[5]?.completedCount ?? 0) + (dayOfWeekBreakdown[6]?.completedCount ?? 0);
  const weekendShare =
    datedFullCompletionCount > 0
      ? Math.round((weekendCount / datedFullCompletionCount) * 100)
      : 0;

  const activeDay =
    selectedDay && selectedDay.dateStr.startsWith(`${year}-`) ? selectedDay : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* 365-Day Completion Calendar Heatmap (8 cols) */}
      <section
        aria-labelledby="heatmap-heading"
        className="console-panel p-5 sm:p-6 lg:col-span-8 flex flex-col justify-between space-y-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="heatmap-heading" className="text-lg font-bold text-[#F1F5F9]">
              {year} Daily Completion Heatmap
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5 font-mono tabular-nums">
              {heatmap.totalFullDatedInYear} exact-date completions across {heatmap.activeDays} days
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#64748B]">
            <span>0</span>
            <span className="inline-block w-2.5 h-2.5 bg-[#1B2230] border border-[#2D364A]" />
            <span className="inline-block w-2.5 h-2.5 bg-emerald-700/80" />
            <span className="inline-block w-2.5 h-2.5 bg-emerald-500" />
            <span className="inline-block w-2.5 h-2.5 bg-[#F5A623]" />
            <span>3+</span>
          </div>
        </div>

        <div className="overflow-x-auto bg-[#11141B] border border-[#2D364A] p-3">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full min-w-[640px] h-auto block"
            role="group"
            aria-label={`${year} daily completion calendar heatmap`}
          >
            {monthMarkers.map((m) => (
              <text
                key={m.month}
                x={leftPad + m.weekIndex * step}
                y={11}
                fill="#64748B"
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
              >
                {MONTH_SHORT[m.month - 1]}
              </text>
            ))}

            {[
              { idx: 0, label: 'Mon' },
              { idx: 2, label: 'Wed' },
              { idx: 4, label: 'Fri' },
              { idx: 6, label: 'Sun' },
            ].map((row) => (
              <text
                key={row.idx}
                x={0}
                y={topPad + row.idx * step + 9}
                fill="#64748B"
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
              >
                {row.label}
              </text>
            ))}

            {heatmap.days.map((day) => {
              const x = leftPad + day.weekIndex * step;
              const y = topPad + day.dayOfWeek * step;
              const fill =
                day.count === 0
                  ? '#1B2230'
                  : day.count === 1
                    ? '#15803D'
                    : day.count === 2
                      ? '#22C55E'
                      : '#F5A623';
              const isSelected = activeDay?.dateStr === day.dateStr;

              return (
                <rect
                  key={day.dateStr}
                  x={x}
                  y={y}
                  width={cellSize}
                  height={cellSize}
                  rx="1"
                  fill={fill}
                  stroke={isSelected ? '#F1F5F9' : 'none'}
                  strokeWidth={isSelected ? 1.4 : 0}
                  tabIndex={day.count > 0 ? 0 : undefined}
                  role={day.count > 0 ? 'button' : undefined}
                  aria-label={
                    day.count > 0
                      ? `${day.dateStr}: ${day.count} completed (${day.games.map((g) => g.title).join(', ')})`
                      : undefined
                  }
                  className={day.count > 0 ? 'cursor-pointer focus:outline-none' : ''}
                  onClick={() => {
                    if (day.count > 0) setSelectedDay(day);
                  }}
                  onFocus={() => {
                    if (day.count > 0) setSelectedDay(day);
                  }}
                  onKeyDown={(e) => {
                    if (day.count > 0 && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      setSelectedDay(day);
                    }
                  }}
                >
                  <title>
                    {day.dateStr}: {day.count} completed
                    {day.count > 0 ? ` (${day.games.map((g) => g.title).join(', ')})` : ''}
                  </title>
                </rect>
              );
            })}
          </svg>
        </div>

        <div className="px-3.5 py-2.5 bg-[#141822] border border-[#2D364A] text-xs min-h-[42px] flex flex-wrap items-center justify-between gap-2">
          {activeDay ? (
            <>
              <span className="font-mono text-[#F5A623] shrink-0">
                {activeDay.dateStr} ({activeDay.count} beat)
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {activeDay.games.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onSelectGame(g)}
                    className="text-[#F1F5F9] hover:text-[#F5A623] underline decoration-[#3E4B66] cursor-pointer"
                  >
                    {g.title} ({formatDuration(g.effectivePlaytimeSeconds, true)})
                  </button>
                ))}
              </div>
            </>
          ) : (
            <span className="text-[#64748B]">
              Click any highlighted day square to inspect games completed on that date.
            </span>
          )}
        </div>
      </section>

      {/* All-Time Day-of-Week Chart (4 cols) */}
      <section
        aria-labelledby="dow-heading"
        className="console-panel p-5 sm:p-6 lg:col-span-4 flex flex-col justify-between"
      >
        <div>
          <div className="flex items-baseline justify-between gap-2 mb-1">
            <h2 id="dow-heading" className="text-lg font-bold text-[#F1F5F9]">
              Day-of-Week Finishes
            </h2>
            <span className="font-mono text-xs text-[#F5A623] tabular-nums">
              {weekendShare}% Sat–Sun
            </span>
          </div>
          <p className="text-xs text-[#94A3B8] mb-5">
            All-time exact-date completions ({datedFullCompletionCount} total)
          </p>

          <div className="space-y-2.5">
            {dayOfWeekBreakdown.map((item) => {
              const pct =
                item.completedCount === 0
                  ? 0
                  : Math.max(4, Math.round((item.completedCount / maxDowCount) * 100));
              const isWeekend = item.dayIndex >= 5;
              return (
                <div key={item.label} className="grid grid-cols-12 items-center gap-2 text-xs">
                  <span
                    className={`col-span-2 font-mono ${
                      isWeekend ? 'text-[#F5A623] font-semibold' : 'text-[#94A3B8]'
                    }`}
                  >
                    {item.label}
                  </span>
                  <div className="col-span-7 h-3 bg-[#11141B] border border-[#2D364A]">
                    <div
                      className={`h-full ${isWeekend ? 'bg-[#F5A623]' : 'bg-sky-400/80'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="col-span-3 font-mono text-right text-[#F1F5F9] tabular-nums">
                    {item.completedCount}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-5 pt-3 border-t border-[#2D364A] flex items-center justify-between text-xs text-[#64748B] font-mono tabular-nums">
          <span>Weekend finishes</span>
          <span className="text-[#F1F5F9]">
            {weekendCount} ({formatHoursDecimal((dayOfWeekBreakdown[5]?.completedSeconds ?? 0) + (dayOfWeekBreakdown[6]?.completedSeconds ?? 0))})
          </span>
        </div>
      </section>
    </div>
  );
}
