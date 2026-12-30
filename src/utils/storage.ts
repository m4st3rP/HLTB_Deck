import { PickerPreferences, SavedCsvMeta, TournamentHistoryEntry } from '../types/hltb';

export const CSV_STORAGE_KEY = 'hltb_deck_csv_v1';
export const PREFS_STORAGE_KEY = 'hltb_deck_prefs_v1';

export const DEFAULT_PICKER_PREFS: PickerPreferences = {
  shortlistedIds: [],
  excludedIds: [],
  poolMode: 'both',
  weights: {
    pausedBoost: 1.5,
    ageBias: 'older',
    ageStrength: 1.5,
    sunkTimeBoost: 1.5,
  },
  tournamentHistory: [],
};

export interface StoredCsvPayload {
  rawText: string;
  meta: SavedCsvMeta;
}

export interface SaveCsvResult {
  meta: SavedCsvMeta;
  persisted: boolean;
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return (globalThis as unknown as { localStorage?: Storage }).localStorage ?? null;
    }
    return null;
  } catch {
    return null;
  }
}

export function loadSavedCsv(): StoredCsvPayload | null {
  try {
    const storage = getStorage();
    if (!storage) return null;
    const raw = storage.getItem(CSV_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredCsvPayload>;
    if (
      typeof parsed?.rawText === 'string' &&
      parsed.rawText.length > 0 &&
      parsed.meta &&
      typeof parsed.meta.fileName === 'string' &&
      typeof parsed.meta.uploadedAt === 'string'
    ) {
      return {
        rawText: parsed.rawText,
        meta: {
          fileName: parsed.meta.fileName,
          uploadedAt: parsed.meta.uploadedAt,
          rowCount: typeof parsed.meta.rowCount === 'number' ? parsed.meta.rowCount : 0,
        },
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCustomCsv(
  rawText: string,
  fileName: string,
  rowCount: number
): SaveCsvResult {
  const meta: SavedCsvMeta = {
    fileName,
    uploadedAt: new Date().toISOString(),
    rowCount,
  };
  try {
    const storage = getStorage();
    if (!storage) return { meta, persisted: false };
    const payload: StoredCsvPayload = { rawText, meta };
    storage.setItem(CSV_STORAGE_KEY, JSON.stringify(payload));
    return { meta, persisted: true };
  } catch {
    return { meta, persisted: false };
  }
}

export function clearSavedCsv(): void {
  try {
    getStorage()?.removeItem(CSV_STORAGE_KEY);
  } catch {
    // Ignore storage removal issues gracefully
  }
}

export function clearPickerPreferences(): void {
  try {
    getStorage()?.removeItem(PREFS_STORAGE_KEY);
  } catch {
    // Ignore storage removal issues gracefully
  }
}

export function clearAllLocalData(): void {
  clearSavedCsv();
  clearPickerPreferences();
}

function isValidHistoryEntry(entry: unknown): entry is TournamentHistoryEntry {
  if (!entry || typeof entry !== 'object') return false;
  const e = entry as Record<string, unknown>;
  return (
    typeof e.id === 'string' &&
    typeof e.date === 'string' &&
    typeof e.winnerId === 'string' &&
    typeof e.winnerTitle === 'string' &&
    (typeof e.runnerUpTitle === 'string' || e.runnerUpTitle === null) &&
    (e.poolMode === 'both' || e.poolMode === 'backlog' || e.poolMode === 'paused') &&
    typeof e.entrantCount === 'number'
  );
}

export function loadPickerPreferences(): PickerPreferences {
  try {
    const storage = getStorage();
    if (!storage) return DEFAULT_PICKER_PREFS;
    const raw = storage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PICKER_PREFS;
    const parsed = JSON.parse(raw) as Partial<PickerPreferences>;
    return {
      shortlistedIds: Array.isArray(parsed.shortlistedIds)
        ? parsed.shortlistedIds.filter((id): id is string => typeof id === 'string')
        : [],
      excludedIds: Array.isArray(parsed.excludedIds)
        ? parsed.excludedIds.filter((id): id is string => typeof id === 'string')
        : [],
      poolMode:
        parsed.poolMode === 'backlog' || parsed.poolMode === 'paused' || parsed.poolMode === 'both'
          ? parsed.poolMode
          : 'both',
      weights: {
        pausedBoost:
          typeof parsed.weights?.pausedBoost === 'number' && Number.isFinite(parsed.weights.pausedBoost)
            ? parsed.weights.pausedBoost
            : DEFAULT_PICKER_PREFS.weights.pausedBoost,
        ageBias:
          parsed.weights?.ageBias === 'older' ||
          parsed.weights?.ageBias === 'newer' ||
          parsed.weights?.ageBias === 'neutral'
            ? parsed.weights.ageBias
            : DEFAULT_PICKER_PREFS.weights.ageBias,
        ageStrength:
          typeof parsed.weights?.ageStrength === 'number' && Number.isFinite(parsed.weights.ageStrength)
            ? parsed.weights.ageStrength
            : DEFAULT_PICKER_PREFS.weights.ageStrength,
        sunkTimeBoost:
          typeof parsed.weights?.sunkTimeBoost === 'number' &&
          Number.isFinite(parsed.weights.sunkTimeBoost)
            ? parsed.weights.sunkTimeBoost
            : DEFAULT_PICKER_PREFS.weights.sunkTimeBoost,
      },
      tournamentHistory: Array.isArray(parsed.tournamentHistory)
        ? parsed.tournamentHistory.filter(isValidHistoryEntry)
        : [],
    };
  } catch {
    return DEFAULT_PICKER_PREFS;
  }
}

export function savePickerPreferences(prefs: PickerPreferences): boolean {
  try {
    const storage = getStorage();
    if (!storage) return false;
    storage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    return true;
  } catch {
    return false;
  }
}
