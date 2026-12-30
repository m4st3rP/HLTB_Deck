import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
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
  clearAllLocalData,
  clearSavedCsv,
  DEFAULT_PICKER_PREFS,
  loadPickerPreferences,
  loadSavedCsv,
  saveCustomCsv,
  savePickerPreferences,
} from './utils/storage';
import { TopBar } from './components/TopBar';
import { EmptyLibraryView } from './components/EmptyLibraryView';
import { OverviewView } from './components/OverviewView';
import { GameInspectorDrawer } from './components/GameInspectorDrawer';
import { ImportCsvModal } from './components/ImportCsvModal';

const TimelinesView = lazy(() =>
  import('./components/TimelinesView').then((m) => ({ default: m.TimelinesView }))
);
const BacklogView = lazy(() =>
  import('./components/BacklogView').then((m) => ({ default: m.BacklogView }))
);
const DeepInsightsView = lazy(() =>
  import('./components/DeepInsightsView').then((m) => ({ default: m.DeepInsightsView }))
);
const NextGameView = lazy(() =>
  import('./components/NextGameView').then((m) => ({ default: m.NextGameView }))
);
const LibraryView = lazy(() =>
  import('./components/LibraryView').then((m) => ({ default: m.LibraryView }))
);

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

function ViewFallback() {
  return (
    <div className="console-panel p-8 text-center">
      <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#94A3B8]">
        Loading Deck Module…
      </p>
    </div>
  );
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(parseHashView);
  const [library, setLibrary] = useState<{ games: GameEntry[]; meta: SavedCsvMeta | null }>(
    loadInitialLibrary
  );

  const [prefs, setPrefs] = useState<PickerPreferences>(() => loadPickerPreferences());
  const shouldPersistPrefsRef = useRef(false);

  const [selectedGame, setSelectedGame] = useState<GameEntry | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [storageWarning, setStorageWarning] = useState(false);

  const [libraryDrilldown, setLibraryDrilldown] = useState<LibraryDrilldownFilter | null>(null);
  const [pickerInitialPool, setPickerInitialPool] = useState<PoolMode | null>(null);

  const games = library.games;
  const csvMeta = library.meta;
  const hasData = games.length > 0 && csvMeta !== null;

  // Persist picker preferences outside state updater functions
  useEffect(() => {
    if (!shouldPersistPrefsRef.current) return;
    savePickerPreferences(prefs);
  }, [prefs]);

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
      shouldPersistPrefsRef.current = true;
      setPrefs(updater);
    },
    []
  );

  const handleCommitCsv = useCallback(
    (rawText: string, fileName: string, parsed: ParseResult) => {
      const { meta, persisted } = saveCustomCsv(rawText, fileName, parsed.games.length);
      setLibrary({ games: parsed.games, meta });
      setStorageWarning(!persisted);
      setSelectedGame(null);
    },
    []
  );

  const handleClearSavedCsv = useCallback(() => {
    shouldPersistPrefsRef.current = false;
    clearAllLocalData();
    setLibrary({ games: [], meta: null });
    setPrefs(DEFAULT_PICKER_PREFS);
    setSelectedGame(null);
    setStorageWarning(false);
    setLibraryDrilldown(null);
    setPickerInitialPool(null);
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

  const needsDeepAnalytics = hasData && (activeView === 'timelines' || activeView === 'insights');
  const analytics = useMemo(() => computeAnalytics(games), [games]);
  const deepAnalytics = useMemo(
    () => (needsDeepAnalytics ? computeDeepAnalytics(games) : null),
    [games, needsDeepAnalytics]
  );

  const isOverlayOpen = Boolean(selectedGame) || importOpen;

  return (
    <div className="min-h-screen flex flex-col bg-[#11141B] text-[#F1F5F9]">
      <TopBar
        activeView={activeView}
        hasData={hasData}
        onNavigate={navigate}
        onOpenImport={() => setImportOpen(true)}
      />

      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-7 sm:py-9">
        {storageWarning && hasData && (
          <div
            role="status"
            className="mb-6 bg-[#F5A623]/10 border border-[#F5A623]/40 px-4 py-3 flex items-start justify-between gap-3 text-xs text-[#F1F5F9]"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Your CSV loaded in memory for this session, but browser storage could not persist it
                (likely exceeding the ~5 MB <span className="font-mono">localStorage</span> quota or
                running in private mode). Refreshing the page will require importing again.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStorageWarning(false)}
              aria-label="Dismiss storage warning"
              className="p-1 text-[#94A3B8] hover:text-[#F1F5F9] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {!hasData ? (
          <EmptyLibraryView onCommitCsv={handleCommitCsv} />
        ) : (
          <Suspense fallback={<ViewFallback />}>
            {activeView === 'overview' && (
              <OverviewView
                analytics={analytics}
                csvMeta={csvMeta}
                onSelectGame={setSelectedGame}
                onDrilldownLibrary={handleDrilldownLibrary}
                onNavigate={navigate}
              />
            )}

            {activeView === 'timelines' && deepAnalytics && (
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

            {activeView === 'insights' && deepAnalytics && (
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
                isOverlayOpen={isOverlayOpen}
                initialPoolMode={pickerInitialPool}
                onClearInitialPool={() => setPickerInitialPool(null)}
                onUpdatePrefs={updatePrefs}
                onToggleShortlist={toggleShortlist}
                onToggleExclude={toggleExclude}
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
          </Suspense>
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
