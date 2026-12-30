import { PickerPreferences, SavedCsvMeta } from '../types/hltb';

const CSV_STORAGE_KEY = 'hltb_deck_csv_v1';
const PREFS_STORAGE_KEY = 'hltb_deck_prefs_v1';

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

export function loadSavedCsv(): StoredCsvPayload | null {
  try {
    const raw = window.localStorage.getItem(CSV_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredCsvPayload;
    if (typeof parsed?.rawText === 'string' && parsed.rawText.length > 0 && parsed.meta) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCustomCsv(rawText: string, fileName: string, rowCount: number): SavedCsvMeta {
  const meta: SavedCsvMeta = {
    fileName,
    uploadedAt: new Date().toISOString(),
    isCustom: true,
    rowCount,
  };
  try {
    const payload: StoredCsvPayload = { rawText, meta };
    window.localStorage.setItem(CSV_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota issues gracefully
  }
  return meta;
}

export function clearSavedCsv(): void {
  try {
    window.localStorage.removeItem(CSV_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function loadPickerPreferences(): PickerPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PICKER_PREFS;
    const parsed = JSON.parse(raw) as Partial<PickerPreferences>;
    return {
      shortlistedIds: Array.isArray(parsed.shortlistedIds) ? parsed.shortlistedIds : [],
      excludedIds: Array.isArray(parsed.excludedIds) ? parsed.excludedIds : [],
      poolMode:
        parsed.poolMode === 'backlog' || parsed.poolMode === 'paused' || parsed.poolMode === 'both'
          ? parsed.poolMode
          : 'both',
      weights: {
        pausedBoost:
          typeof parsed.weights?.pausedBoost === 'number'
            ? parsed.weights.pausedBoost
            : DEFAULT_PICKER_PREFS.weights.pausedBoost,
        ageBias:
          parsed.weights?.ageBias === 'older' ||
          parsed.weights?.ageBias === 'newer' ||
          parsed.weights?.ageBias === 'neutral'
            ? parsed.weights.ageBias
            : DEFAULT_PICKER_PREFS.weights.ageBias,
        ageStrength:
          typeof parsed.weights?.ageStrength === 'number'
            ? parsed.weights.ageStrength
            : DEFAULT_PICKER_PREFS.weights.ageStrength,
        sunkTimeBoost:
          typeof parsed.weights?.sunkTimeBoost === 'number'
            ? parsed.weights.sunkTimeBoost
            : DEFAULT_PICKER_PREFS.weights.sunkTimeBoost,
      },
      tournamentHistory: Array.isArray(parsed.tournamentHistory) ? parsed.tournamentHistory : [],
    };
  } catch {
    return DEFAULT_PICKER_PREFS;
  }
}

export function savePickerPreferences(prefs: PickerPreferences): void {
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues gracefully
  }
}
