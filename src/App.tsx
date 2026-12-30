import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AppView,
  GameEntry,
  LibraryDrilldownFilter,
  ParseResult,
  PickerPreferences,
  PoolMode,
  SavedCsvMeta,
} from './types/hltb';
import { parseHltbCsv } from './utils/csvParser';
import { computeAnalytics } from './utils/analytics';
import { computeDeepAnalytics } from './utils/deepAnalytics';
import {
  clearSavedCsv,
  loadPickerPreferences,
  loadSavedCsv,
  saveCustomCsv,
  savePickerPreferences,
} from './utils/storage';
import { TopBar } from './components/TopBar';
import { EmptyLibraryView } from './components/EmptyLibraryView';
import { OverviewView } from './components/OverviewView';
import { TimelinesView } from './components/TimelinesView';
import { BacklogView } from './components/BacklogView';
import { DeepInsightsView } from './components/DeepInsightsView';
import { NextGameView } from './components/NextGameView';
import { LibraryView } from './components/LibraryView';
import { GameInspectorDrawer } from './components/GameInspectorDrawer';
import { ImportCsvModal } from './components/ImportCsvModal';

const VALID_VIEWS: AppView[] = [
  'overview',
  'timelines',
  'backlog',
  'insights',
  'next-game',
  'library',
];

function parseHashView(): AppView {
  if (typeof window === 'undefined') return 'overview';
  const cleaned = window.location.hash.replace(/^#\/?/, '').trim() as AppView;
  return VALID_VIEWS.includes(cleaned) ? cleaned : 'overview';
}

function loadInitialLibrary(): { games: GameEntry[]; meta: SavedCsvMeta | null } {
  const saved = loadSavedCsv();
  if (!saved) {
    return { games: [], meta: null };
  }
  try {
    const parsed = parseHltbCsv(saved.rawText);
    if (parsed.games.length === 0) {
      clearSavedCsv();
      return { games: [], meta: null };
    }
    return {
      games: parsed.games,
      meta: { ...saved.meta, rowCount: parsed.games.length },
    };
  } catch {
    clearSavedCsv();
    return { games: [], meta: null };
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(parseHashView);
  const [library, setLibrary] = useState<{ games: GameEntry[]; meta: SavedCsvMeta | null }>(
    loadInitialLibrary
  );

  const [prefs, setPrefs] = useState<PickerPreferences>(() => loadPickerPreferences());
  const [selectedGame, setSelectedGame] = useState<GameEntry | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const [libraryDrilldown, setLibraryDrilldown] = useState<LibraryDrilldownFilter | null>(null);
  const [pickerInitialPool, setPickerInitialPool] = useState<PoolMode | null>(null);

  const games = library.games;
  const csvMeta = library.meta;
  const hasData = games.length > 0 && csvMeta !== null;

  // Hash-based routing for GitHub Pages refresh safety
  useEffect(() => {
    const onHashChange = () => setActiveView(parseHashView());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((view: AppView) => {
    setActiveView(view);
    const targetHash = `#/${view}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const updatePrefs = useCallback(
    (updater: (prev: PickerPreferences) => PickerPreferences) => {
      setPrefs((prev) => {
        const next = updater(prev);
        savePickerPreferences(next);
        return next;
      });
    },
    []
  );

  const handleCommitCsv = useCallback(
    (rawText: string, fileName: string, parsed: ParseResult) => {
      const meta = saveCustomCsv(rawText, fileName, parsed.games.length);
      setLibrary({ games: parsed.games, meta });
      setSelectedGame(null);
    },
    []
  );

  const handleClearSavedCsv = useCallback(() => {
    clearSavedCsv();
    setLibrary({ games: [], meta: null });
    setSelectedGame(null);
  }, []);

  const handleDrilldownLibrary = useCallback(
    (filter: LibraryDrilldownFilter) => {
      setLibraryDrilldown(filter);
      navigate('library');
    },
    [navigate]
  );

  const handleJumpToPicker = useCallback(
    (poolMode: PoolMode) => {
      setPickerInitialPool(poolMode);
      navigate('next-game');
    },
    [navigate]
  );

  const toggleShortlist = useCallback(
    (gameId: string) => {
      updatePrefs((prev) => {
        const exists = prev.shortlistedIds.includes(gameId);
        return {
          ...prev,
          shortlistedIds: exists
            ? prev.shortlistedIds.filter((id) => id !== gameId)
            : [gameId, ...prev.shortlistedIds],
        };
      });
    },
    [updatePrefs]
  );

  const toggleExclude = useCallback(
    (gameId: string) => {
      updatePrefs((prev) => {
        const exists = prev.excludedIds.includes(gameId);
        return {
          ...prev,
          excludedIds: exists
            ? prev.excludedIds.filter((id) => id !== gameId)
            : [gameId, ...prev.excludedIds],
        };
      });
    },
    [updatePrefs]
  );

  const analytics = useMemo(() => computeAnalytics(games), [games]);
  const deepAnalytics = useMemo(() => computeDeepAnalytics(games), [games]);

  return (
    <div className="min-h-screen flex flex-col bg-[#11141B] text-[#F1F5F9]">
      <TopBar
        activeView={activeView}
        hasData={hasData}
        onNavigate={navigate}
        onOpenImport={() => setImportOpen(true)}
      />

      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-7 sm:py-9">
        {!hasData ? (
          <EmptyLibraryView onCommitCsv={handleCommitCsv} />
        ) : (
          <>
            {activeView === 'overview' && (
              <OverviewView
                analytics={analytics}
                csvMeta={csvMeta}
                onSelectGame={setSelectedGame}
                onDrilldownLibrary={handleDrilldownLibrary}
                onNavigate={navigate}
              />
            )}

            {activeView === 'timelines' && (
              <TimelinesView
                games={games}
                analytics={analytics}
                deep={deepAnalytics}
                onSelectGame={setSelectedGame}
                onDrilldownLibrary={handleDrilldownLibrary}
              />
            )}

            {activeView === 'backlog' && (
              <BacklogView
                analytics={analytics}
                onSelectGame={setSelectedGame}
                onJumpToPicker={handleJumpToPicker}
              />
            )}

            {activeView === 'insights' && (
              <DeepInsightsView
                analytics={analytics}
                deep={deepAnalytics}
                onSelectGame={setSelectedGame}
                onDrilldownLibrary={handleDrilldownLibrary}
              />
            )}

            {activeView === 'next-game' && (
              <NextGameView
                games={games}
                prefs={prefs}
                initialPoolMode={pickerInitialPool}
                onClearInitialPool={() => setPickerInitialPool(null)}
                onUpdatePrefs={updatePrefs}
                onSelectGame={setSelectedGame}
              />
            )}

            {activeView === 'library' && (
              <LibraryView
                games={games}
                allPlatforms={analytics.allPlatforms}
                availableYears={analytics.availableCompletionYears}
                initialFilter={libraryDrilldown}
                onClearInitialFilter={() => setLibraryDrilldown(null)}
                onSelectGame={setSelectedGame}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-[#2D364A] bg-[#141822]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>HLTB Deck · Client-side static analytics for HowLongToBeat CSV exports</span>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="text-[#94A3B8] hover:text-[#F5A623] transition-colors cursor-pointer"
          >
            {hasData ? 'Update or clear saved CSV' : 'Import HLTB CSV export'}
          </button>
        </div>
      </footer>

      <GameInspectorDrawer
        game={selectedGame}
        isShortlisted={selectedGame ? prefs.shortlistedIds.includes(selectedGame.id) : false}
        isExcluded={selectedGame ? prefs.excludedIds.includes(selectedGame.id) : false}
        onClose={() => setSelectedGame(null)}
        onToggleShortlist={toggleShortlist}
        onToggleExclude={toggleExclude}
      />

      <ImportCsvModal
        isOpen={importOpen}
        currentMeta={csvMeta}
        onClose={() => setImportOpen(false)}
        onCommitCsv={handleCommitCsv}
        onClearSavedCsv={handleClearSavedCsv}
      />
    </div>
  );
}
