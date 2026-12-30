import { Upload } from 'lucide-react';
import { AppView } from '../types/hltb';

interface TopBarProps {
  activeView: AppView;
  hasData: boolean;
  onNavigate: (view: AppView) => void;
  onOpenImport: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'timelines', label: 'Timelines' },
  { id: 'backlog', label: 'Backlog' },
  { id: 'insights', label: 'Insights' },
  { id: 'next-game', label: 'Next Game' },
  { id: 'library', label: 'Library' },
];

export function TopBar({ activeView, hasData, onNavigate, onOpenImport }: TopBarProps) {
  return (
    <div className="border-b border-[#2D364A] bg-[#141822]">
      <header className="sticky top-0 z-30 bg-[#141822]/95 backdrop-blur-sm border-b border-[#2D364A] md:border-b-0">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="#/overview"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('overview');
            }}
            className="font-display text-lg font-bold tracking-wider text-[#F1F5F9] hover:text-[#F5A623] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5A623]"
          >
            HLTB DECK
          </a>

          {/* Zone 2: Clean single-line text navigation links */}
          {hasData && (
            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-6"
            >
              {NAV_ITEMS.map((item) => {
                const isActive = activeView === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#/${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(item.id);
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5A623] ${
                      isActive
                        ? 'text-[#F5A623]'
                        : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[2px] bg-[#F5A623]"
                      />
                    )}
                  </a>
                );
              })}
            </nav>
          )}

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#11141B] bg-[#F5A623] hover:bg-[#FBBF49] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623]"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Import CSV</span>
            </button>
          </div>
        </div>
      </header>

      {/* Non-sticky mobile navigation strip keeps sticky chrome under 7% of mobile height */}
      {hasData && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden grid grid-cols-3 gap-1 px-2 py-1.5 bg-[#11141B]"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`px-1 py-2 text-xs font-medium text-center transition-colors whitespace-nowrap min-h-[38px] cursor-pointer ${
                  isActive
                    ? 'bg-[#232A3A] text-[#F5A623] border border-[#F5A623]/60'
                    : 'text-[#94A3B8] border border-transparent hover:text-[#F1F5F9]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
