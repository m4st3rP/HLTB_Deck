import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, FileText, Search, X } from 'lucide-react';
import {
  GameEntry,
  LibraryDrilldownFilter,
  PrimaryStatus,
} from '../types/hltb';
import { formatDuration, formatPartialDate } from '../utils/csvParser';
import { STATUS_COLORS } from '../utils/statusTheme';

interface LibraryViewProps {
  games: GameEntry[];
  allPlatforms: string[];
  availableYears: number[];
  initialFilter: LibraryDrilldownFilter | null;
  onClearInitialFilter: () => void;
  onSelectGame: (game: GameEntry) => void;
}

type SortKey = 'title' | 'platform' | 'status' | 'playtime' | 'rating' | 'completed' | 'updated';
type RatingFilter = 'all' | 'rated' | 'unrated' | '80plus';

const STATUS_TABS: Array<{ id: PrimaryStatus | 'ALL'; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'Playing', label: 'Playing' },
  { id: 'Paused', label: 'Paused' },
  { id: 'Backlog', label: 'Backlog' },
  { id: 'Completed', label: 'Completed' },
  { id: 'Retired', label: 'Retired' },
  { id: 'Unsure', label: 'Unsure' },
];

const PAGE_SIZE = 50;

export function LibraryView({
  games,
  allPlatforms,
  availableYears,
  initialFilter,
  onClearInitialFilter,
  onSelectGame,
}: LibraryViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PrimaryStatus | 'ALL'>('ALL');
  const [platformFilter, setPlatformFilter] = useState<string>('ALL');
  const [yearFilter, setYearFilter] = useState<string>('ALL');
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>('all');
  const [notesOnly, setNotesOnly] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('updated');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!initialFilter) return;
    setStatusFilter(initialFilter.status ?? 'ALL');
    setPlatformFilter(initialFilter.platform ?? 'ALL');
    setYearFilter(initialFilter.year ? String(initialFilter.year) : 'ALL');
    setSearch(initialFilter.search ?? '');
    setRatingFilter('all');
    setNotesOnly(false);
    setPage(1);
    onClearInitialFilter();
  }, [initialFilter, onClearInitialFilter]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'title' || key === 'platform' || key === 'status' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const resetAllFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setPlatformFilter('ALL');
    setYearFilter('ALL');
    setRatingFilter('all');
    setNotesOnly(false);
    setPage(1);
  };

  const hasActiveFilters =
    search.trim().length > 0 ||
    statusFilter !== 'ALL' ||
    platformFilter !== 'ALL' ||
    yearFilter !== 'ALL' ||
    ratingFilter !== 'all' ||
    notesOnly;

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    const yearNum = yearFilter !== 'ALL' ? Number(yearFilter) : null;

    const list = games.filter((g) => {
      if (statusFilter !== 'ALL') {
        // When filtering Completed, also include Playing+Completed live-service games
        if (statusFilter === 'Completed') {
          if (!g.flags.completed) return false;
        } else if (g.primaryStatus !== statusFilter) {
          return false;
        }
      }

      if (platformFilter !== 'ALL' && g.platform !== platformFilter) return false;
      if (yearNum !== null && g.completionDate.year !== yearNum) return false;

      if (ratingFilter === 'rated' && g.reviewScore === null) return false;
      if (ratingFilter === 'unrated' && g.reviewScore !== null) return false;
      if (ratingFilter === '80plus' && (g.reviewScore ?? 0) < 80) return false;

      if (notesOnly && !g.hasAnyNotes) return false;

      if (q) {
        const haystack = `${g.title} ${g.platform} ${g.storefront} ${g.generalNotes} ${g.reviewNotes} ${g.retiredNotes} ${g.mainStoryNotes} ${g.mainPlusSidesNotes} ${g.completionistNotes} ${g.speedAnyNotes} ${g.speed100Notes}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      switch (sortKey) {
        case 'title':
          return a.title.localeCompare(b.title) * mult;
        case 'platform':
          return a.platform.localeCompare(b.platform) * mult;
        case 'status':
          return a.primaryStatus.localeCompare(b.primaryStatus) * mult;
        case 'playtime':
          return (a.effectivePlaytimeSeconds - b.effectivePlaytimeSeconds) * mult;
        case 'rating':
          return ((a.reviewScore ?? -1) - (b.reviewScore ?? -1)) * mult;
        case 'completed':
          return (a.completionDate.sortKey - b.completionDate.sortKey) * mult;
        case 'updated':
          return ((a.updatedTimestamp ?? 0) - (b.updatedTimestamp ?? 0)) * mult;
      }
    });

    return list;
  }, [games, search, statusFilter, platformFilter, yearFilter, ratingFilter, notesOnly, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredGames.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedGames = filteredGames.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return null;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 inline ml-1 text-[#F5A623]" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3 h-3 inline ml-1 text-[#F5A623]" aria-hidden="true" />
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#2D364A] pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F1F5F9]">
            Library Explorer &amp; Notes
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B8] font-mono tabular-nums">
            Showing {filteredGames.length.toLocaleString()} of {games.length.toLocaleString()} entries · Click any row to inspect full notes
          </p>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#F5A623] bg-[#1A1F2B] border border-[#2D364A] hover:border-[#F5A623]/60 self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Filters</span>
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="console-panel p-4 space-y-4">
        {/* Status Segmented Tabs */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by status">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.id);
                  setPage(1);
                }}
                aria-pressed={active}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#232A3A] text-[#F5A623] border border-[#F5A623]/60'
                    : 'bg-[#141822] text-[#94A3B8] border border-[#2D364A] hover:text-[#F1F5F9]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search & Facet Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-5 relative">
            <label htmlFor="library-search" className="sr-only">
              Search games, platforms, and notes
            </label>
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="library-search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search title, platform, or notes..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#11141B] border border-[#2D364A] text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#F5A623]"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="library-platform-filter" className="sr-only">
              Filter by platform
            </label>
            <select
              id="library-platform-filter"
              value={platformFilter}
              onChange={(e) => {
                setPlatformFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-[#11141B] border border-[#2D364A] text-[#F1F5F9] focus:outline-none focus:border-[#F5A623]"
            >
              <option value="ALL">All Platforms</option>
              {allPlatforms.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="library-year-filter" className="sr-only">
              Filter by completion year
            </label>
            <select
              id="library-year-filter"
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-[#11141B] border border-[#2D364A] text-[#F1F5F9] focus:outline-none focus:border-[#F5A623]"
            >
              <option value="ALL">All Years</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  Completed {y}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="library-rating-filter" className="sr-only">
              Filter by rating
            </label>
            <select
              id="library-rating-filter"
              value={ratingFilter}
              onChange={(e) => {
                setRatingFilter(e.target.value as RatingFilter);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-[#11141B] border border-[#2D364A] text-[#F1F5F9] focus:outline-none focus:border-[#F5A623]"
            >
              <option value="all">All Scores</option>
              <option value="80plus">80+ Rated</option>
              <option value="rated">Rated Only</option>
              <option value="unrated">Unrated Only</option>
            </select>
          </div>

          <div className="lg:col-span-1 flex items-center">
            <button
              type="button"
              onClick={() => {
                setNotesOnly((n) => !n);
                setPage(1);
              }}
              aria-pressed={notesOnly}
              className={`w-full px-2.5 py-2 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                notesOnly
                  ? 'bg-[#232A3A] text-[#F5A623] border-[#F5A623]/60'
                  : 'bg-[#11141B] text-[#94A3B8] border-[#2D364A] hover:text-[#F1F5F9]'
              }`}
            >
              Notes
            </button>
          </div>
        </div>
      </div>

      {/* High-Density Data Table */}
      <div className="console-panel overflow-hidden">
        {filteredGames.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-[#94A3B8]">
              No games match your current search and filters.
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-4 px-4 py-2 text-xs font-semibold text-[#11141B] bg-[#F5A623] hover:bg-[#FBBF49] cursor-pointer"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#2D364A] bg-[#141822] text-xs text-[#94A3B8]">
                  <th className="py-2.5 pl-4 pr-3 font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('title')}
                      className="hover:text-[#F1F5F9] cursor-pointer whitespace-nowrap"
                    >
                      Title{renderSortIcon('title')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('status')}
                      className="hover:text-[#F1F5F9] cursor-pointer whitespace-nowrap"
                    >
                      Status{renderSortIcon('status')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('platform')}
                      className="hover:text-[#F1F5F9] cursor-pointer whitespace-nowrap"
                    >
                      Platform{renderSortIcon('platform')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-medium text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('playtime')}
                      className="hover:text-[#F1F5F9] cursor-pointer whitespace-nowrap"
                    >
                      Playtime{renderSortIcon('playtime')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-medium text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('rating')}
                      className="hover:text-[#F1F5F9] cursor-pointer whitespace-nowrap"
                    >
                      Score{renderSortIcon('rating')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-medium text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('completed')}
                      className="hover:text-[#F1F5F9] cursor-pointer whitespace-nowrap"
                    >
                      Completed{renderSortIcon('completed')}
                    </button>
                  </th>
                  <th className="py-2.5 pl-3 pr-4 font-medium text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('updated')}
                      className="hover:text-[#F1F5F9] cursor-pointer whitespace-nowrap"
                    >
                      Updated{renderSortIcon('updated')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2D364A]/60 text-sm">
                {pagedGames.map((game) => {
                  const statusTheme = STATUS_COLORS[game.primaryStatus];
                  return (
                    <tr
                      key={game.id}
                      className="hover:bg-[#232A3A]/70 transition-colors"
                    >
                      <td className="py-2.5 pl-4 pr-3 max-w-[360px]">
                        <button
                          type="button"
                          onClick={() => onSelectGame(game)}
                          className="text-left w-full group flex items-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F5A623]"
                        >
                          <span className="font-medium text-[#F1F5F9] group-hover:text-[#F5A623] transition-colors truncate">
                            {game.title}
                          </span>
                          {game.hasAnyNotes && (
                            <FileText
                              className="w-3.5 h-3.5 text-[#64748B] group-hover:text-[#F5A623] shrink-0"
                              aria-label="Has notes"
                            />
                          )}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                        <span className={`font-medium ${statusTheme.text}`}>
                          {game.primaryStatus}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-[#94A3B8] whitespace-nowrap">
                        {game.platform}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-[#F1F5F9] text-right tabular-nums whitespace-nowrap">
                        {formatDuration(game.effectivePlaytimeSeconds)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-right tabular-nums whitespace-nowrap">
                        {game.reviewScore !== null ? (
                          <span
                            className={
                              game.reviewScore >= 80
                                ? 'text-emerald-400'
                                : game.reviewScore >= 50
                                  ? 'text-[#F5A623]'
                                  : 'text-rose-400'
                            }
                          >
                            {game.reviewScore}
                          </span>
                        ) : (
                          <span className="text-[#475569]">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-[#94A3B8] text-right tabular-nums whitespace-nowrap">
                        {formatPartialDate(game.completionDate)}
                      </td>
                      <td className="py-2.5 pl-3 pr-4 font-mono text-xs text-[#64748B] text-right tabular-nums whitespace-nowrap">
                        {game.updatedAt.slice(0, 10) || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {filteredGames.length > PAGE_SIZE && (
          <div className="px-4 py-3 border-t border-[#2D364A] bg-[#141822] flex items-center justify-between gap-4 text-xs">
            <span className="font-mono text-[#94A3B8] tabular-nums">
              Page {safePage} of {totalPages} ({filteredGames.length} results)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 bg-[#1A1F2B] border border-[#2D364A] text-[#F1F5F9] disabled:opacity-40 hover:border-[#3E4B66] cursor-pointer disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 bg-[#1A1F2B] border border-[#2D364A] text-[#F1F5F9] disabled:opacity-40 hover:border-[#3E4B66] cursor-pointer disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
