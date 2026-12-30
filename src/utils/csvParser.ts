import { GameEntry, ParseResult, PartialDate, PrimaryStatus, StatusFlags } from '../types/hltb';

const REQUIRED_HEADERS = ['Title', 'Completed', 'Backlog', 'Paused'];

/**
 * Parses RFC 4180 CSV text with embedded newlines, doubled quotes, and graceful
 * recovery for HLTB's occasional unescaped trailing quote (e.g. `"CICADAMATA"",""`).
 */
export function parseRawCsvRows(csvText: string): string[][] {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;
  let i = 0;
  const len = cleaned.length;

  while (i < len) {
    const ch = cleaned[i];

    if (inQuotes) {
      if (ch === '"') {
        const next = cleaned[i + 1];
        const afterNext = cleaned[i + 2];
        const afterAfterNext = cleaned[i + 3];

        // Recover malformed trailing literal quote before a quoted next cell: `"TITLE"",""`
        if (next === '"' && afterNext === ',' && afterAfterNext === '"') {
          currentField += '"';
          inQuotes = false;
          i += 2;
          continue;
        }

        // Standard RFC 4180 escaped double quote
        if (next === '"') {
          currentField += '"';
          i += 2;
          continue;
        }

        // Closing quote of field
        inQuotes = false;
        i += 1;
        continue;
      }

      currentField += ch;
      i += 1;
      continue;
    }

    // Outside quotes
    if (ch === '"' && currentField.length === 0) {
      inQuotes = true;
      i += 1;
      continue;
    }

    if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
      i += 1;
      continue;
    }

    if (ch === '\r') {
      if (cleaned[i + 1] === '\n') {
        i += 1;
      }
      currentRow.push(currentField);
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
      i += 1;
      continue;
    }

    if (ch === '\n') {
      currentRow.push(currentField);
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
      i += 1;
      continue;
    }

    currentField += ch;
    i += 1;
  }

  // Flush final row
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

/**
 * Parses HLTB duration strings like "42:38:00", "00:14:00", "462:25:00", or "--".
 * Returns total seconds (0 when unrecorded or invalid).
 */
export function parseDurationSeconds(value: string | undefined): number {
  if (!value) return 0;
  const trimmed = value.trim();
  if (!trimmed || trimmed === '--') return 0;
  const parts = trimmed.split(':').map((p) => Number.parseInt(p, 10));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return 0;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 3600 + parts[1] * 60;
  }
  return 0;
}

/**
 * Parses HLTB dates including partial dates like "2019-04-00" or "2015-00-00".
 */
export function parsePartialDate(value: string | undefined): PartialDate {
  const raw = (value ?? '').trim();
  if (!raw) {
    return { raw: '', year: null, month: null, day: null, precision: 'none', sortKey: 0 };
  }

  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return { raw, year: null, month: null, day: null, precision: 'none', sortKey: 0 };
  }

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);

  if (year <= 0) {
    return { raw, year: null, month: null, day: null, precision: 'none', sortKey: 0 };
  }

  const validMonth = month >= 1 && month <= 12 ? month : null;
  const validDay = validMonth !== null && day >= 1 && day <= 31 ? day : null;

  const precision =
    validMonth !== null && validDay !== null
      ? 'full'
      : validMonth !== null
        ? 'month'
        : 'year';

  const sortKey = year * 10000 + (validMonth ?? 0) * 100 + (validDay ?? 0);

  return {
    raw,
    year,
    month: validMonth,
    day: validDay,
    precision,
    sortKey,
  };
}

export function parseTimestampMs(value: string | undefined): number | null {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return null;
  const isoCandidate = trimmed.includes('T') ? trimmed : trimmed.replace(' ', 'T') + 'Z';
  const parsed = Date.parse(isoCandidate);
  return Number.isNaN(parsed) ? null : parsed;
}

export function determinePrimaryStatus(flags: StatusFlags): PrimaryStatus {
  if (flags.playing) return 'Playing';
  if (flags.paused && !flags.retired) return 'Paused';
  if (flags.completed) return 'Completed';
  if (flags.retired) return 'Retired';
  if (flags.unsure) return 'Unsure';
  if (flags.backlog) return 'Backlog';
  return 'Unsure';
}

function listActiveFlagNames(flags: StatusFlags): string[] {
  const names: string[] = [];
  if (flags.playing) names.push('Playing');
  if (flags.paused) names.push('Paused');
  if (flags.backlog) names.push('Backlog');
  if (flags.completed) names.push('Completed');
  if (flags.retired) names.push('Retired');
  if (flags.unsure) names.push('Unsure');
  if (flags.replay) names.push('Replay');
  if (flags.custom1) names.push('Custom');
  return names;
}

export function formatDuration(seconds: number, compact = false): string {
  if (!seconds || seconds <= 0) return '—';
  const totalMinutes = Math.round(seconds / 60);
  if (totalMinutes < 1) return '<1m';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  if (compact && hours >= 100) return `${hours}h`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

export function formatHoursDecimal(seconds: number): string {
  if (!seconds || seconds <= 0) return '0h';
  const hours = seconds / 3600;
  if (hours >= 100) return `${Math.round(hours).toLocaleString()}h`;
  return `${hours.toFixed(1)}h`;
}

export function formatPartialDate(date: PartialDate): string {
  if (date.precision === 'none' || !date.year) return '—';
  if (date.precision === 'year') return `${date.year}`;
  if (date.precision === 'month' && date.month) {
    return `${date.year}-${String(date.month).padStart(2, '0')}`;
  }
  return date.raw;
}

export function formatDaysAgo(days: number | null): string {
  if (days === null || days < 0) return '—';
  if (days < 30) return `${days}d`;
  const months = Math.floor(days / 30.4375);
  if (months < 12) return `${months}mo`;
  const years = Math.floor(days / 365.25);
  const remMonths = Math.floor((days - years * 365.25) / 30.4375);
  if (remMonths === 0) return `${years}y`;
  return `${years}y ${remMonths}m`;
}

export function parseHltbCsv(csvText: string): ParseResult {
  const rawRows = parseRawCsvRows(csvText);
  if (rawRows.length === 0) {
    throw new Error('The CSV file is empty.');
  }

  const headers = rawRows[0].map((h) => h.trim());
  const headerMap = new Map<string, number>();
  headers.forEach((h, idx) => headerMap.set(h, idx));

  const missingHeaders = REQUIRED_HEADERS.filter((req) => !headerMap.has(req));
  if (missingHeaders.length > 0) {
    throw new Error(
      `Missing expected HowLongToBeat columns: ${missingHeaders.join(', ')}. Please export your full game list CSV from HowLongToBeat.`
    );
  }

  const warnings: string[] = [];
  const get = (row: string[], col: string): string => {
    const idx = headerMap.get(col);
    if (idx === undefined || idx >= row.length) return '';
    return row[idx] ?? '';
  };

  const rawGames: Omit<GameEntry, 'backlogAgeDays' | 'pausedStaleDays'>[] = [];
  let maxTimestamp = 0;

  for (let r = 1; r < rawRows.length; r++) {
    const row = rawRows[r];
    if (row.length !== headers.length) {
      warnings.push(`Row ${r + 1} had ${row.length} columns (expected ${headers.length}).`);
    }

    const title = get(row, 'Title').trim();
    if (!title) {
      warnings.push(`Skipped empty title at row ${r + 1}.`);
      continue;
    }

    const rawPlatform = get(row, 'Platform').trim();
    const platform = rawPlatform || 'Unassigned';

    const isX = (col: string) => get(row, col).trim().toUpperCase() === 'X';
    const flags: StatusFlags = {
      playing: isX('Playing'),
      backlog: isX('Backlog'),
      replay: isX('Replay'),
      custom1: isX('Custom-1'),
      paused: isX('Paused'),
      unsure: isX('Unsure'),
      completed: isX('Completed'),
      retired: isX('Retired'),
    };

    const primaryStatus = determinePrimaryStatus(flags);
    const activeFlagNames = listActiveFlagNames(flags);

    const progressSeconds = parseDurationSeconds(get(row, 'Progress'));
    const mainStorySeconds = parseDurationSeconds(get(row, 'Main Story'));
    const mainPlusSidesSeconds = parseDurationSeconds(get(row, 'Main + Sides'));
    const completionistSeconds = parseDurationSeconds(get(row, 'Completionist'));
    const speedAnySeconds = parseDurationSeconds(get(row, 'Speed Any%'));
    const speed100Seconds = parseDurationSeconds(get(row, 'Speed 100%'));
    const coOpSeconds = parseDurationSeconds(get(row, 'Co-Op'));
    const multiPlayerSeconds = parseDurationSeconds(get(row, 'Multi-Player'));

    // Primary playtime: Progress if recorded, otherwise best logged completion/MP time
    const fallbackSeconds = Math.max(
      mainStorySeconds,
      mainPlusSidesSeconds,
      completionistSeconds,
      multiPlayerSeconds,
      coOpSeconds
    );
    const effectivePlaytimeSeconds = progressSeconds > 0 ? progressSeconds : fallbackSeconds;

    const reviewRaw = get(row, 'Review').trim();
    const parsedScore = Number.parseInt(reviewRaw, 10);
    const reviewScore =
      !Number.isNaN(parsedScore) && parsedScore > 0 && parsedScore <= 100 ? parsedScore : null;

    const addedAt = get(row, 'Added').trim();
    const updatedAt = get(row, 'Updated').trim();
    const addedTimestamp = parseTimestampMs(addedAt);
    const updatedTimestamp = parseTimestampMs(updatedAt);

    if (addedTimestamp && addedTimestamp > maxTimestamp) maxTimestamp = addedTimestamp;
    if (updatedTimestamp && updatedTimestamp > maxTimestamp) maxTimestamp = updatedTimestamp;

    const retiredNotes = get(row, 'Retired Notes').trim();
    const mainStoryNotes = get(row, 'Main Story Notes').trim();
    const mainPlusSidesNotes = get(row, 'Main + Sides Notes').trim();
    const completionistNotes = get(row, 'Completionist Notes').trim();
    const speedAnyNotes = get(row, 'Speed Any% Notes').trim();
    const speed100Notes = get(row, 'Speed 100% Notes').trim();
    const generalNotes = get(row, 'General Notes').trim();
    const reviewNotes = get(row, 'Review Notes').trim();

    const hasAnyNotes = Boolean(
      generalNotes ||
        reviewNotes ||
        retiredNotes ||
        mainStoryNotes ||
        mainPlusSidesNotes ||
        completionistNotes ||
        speedAnyNotes ||
        speed100Notes
    );

    const id = `${title.toLowerCase()}__${platform.toLowerCase()}__${addedAt || r}`;

    rawGames.push({
      id,
      rowIndex: r,
      title,
      platform,
      rawPlatform,
      flags,
      primaryStatus,
      activeFlagNames,
      retiredNotes,
      startDate: parsePartialDate(get(row, 'Start Date')),
      completionDate: parsePartialDate(get(row, 'Completion Date')),
      playthrough: get(row, 'Playthrough').trim(),
      progressSeconds,
      mainStorySeconds,
      mainStoryNotes,
      mainPlusSidesSeconds,
      mainPlusSidesNotes,
      completionistSeconds,
      completionistNotes,
      speedAnySeconds,
      speedAnyNotes,
      speed100Seconds,
      speed100Notes,
      coOpSeconds,
      multiPlayerSeconds,
      effectivePlaytimeSeconds,
      generalNotes,
      storefront: get(row, 'Storefront').trim(),
      reviewScore,
      reviewNotes,
      addedAt,
      addedTimestamp,
      updatedAt,
      updatedTimestamp,
      hasAnyNotes,
    });
  }

  // Reference clock: latest timestamp in CSV or current clock, whichever is later (avoids negative ages)
  const referenceTimestamp = Math.max(maxTimestamp, Date.now());
  const msPerDay = 86_400_000;

  // Ensure deterministic unique IDs even if identical title+platform+addedAt occur
  const seenIds = new Map<string, number>();
  const games: GameEntry[] = rawGames.map((g) => {
    const count = seenIds.get(g.id) ?? 0;
    seenIds.set(g.id, count + 1);
    const uniqueId = count === 0 ? g.id : `${g.id}__${count + 1}`;

    const backlogAgeDays =
      g.addedTimestamp !== null
        ? Math.max(0, Math.floor((referenceTimestamp - g.addedTimestamp) / msPerDay))
        : null;

    const pausedAnchor = g.updatedTimestamp ?? g.addedTimestamp;
    const pausedStaleDays =
      g.primaryStatus === 'Paused' && pausedAnchor !== null
        ? Math.max(0, Math.floor((referenceTimestamp - pausedAnchor) / msPerDay))
        : null;

    return {
      ...g,
      id: uniqueId,
      backlogAgeDays,
      pausedStaleDays,
    };
  });

  return {
    games,
    warnings,
    detectedColumns: headers,
    referenceTimestamp,
  };
}
