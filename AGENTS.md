# AGENTS.md

Guidelines for AI coding agents and contributors working on **HLTB Deck**.

## Project Overview

**HLTB Deck** is a 100% static, client-side React + TypeScript + Vite web application designed for GitHub Pages hosting. It parses user-imported HowLongToBeat (HLTB) CSV exports in the browser, persists them in `localStorage`, and renders analytics views plus a Next-Game Decision Studio (Head-to-Head Tournament & Weighted Randomizer).

## Non-Negotiable Invariants

1. **No Personal Data in Repo**: Never commit or bundle a user's personal `.csv` export in `public/`, `src/`, or tests. Unit tests in `src/utils/hltb.test.ts` must use synthetic fixture data only.
2. **100% Static / GitHub Pages Compatible**:
   - Keep `base: './'` in `vite.config.ts` so the site works under `https://<user>.github.io/<repo>/`.
   - Keep hash-based navigation (`#/overview`, `#/timelines`, `#/backlog`, `#/insights`, `#/next-game`, `#/library`) so page reloads never 404 on GitHub Pages.
   - Do not introduce backend API routes, external databases, or network calls for user data.
3. **Decoupled Pure Logic**: Keep CSV parsing (`src/utils/csvParser.ts`), analytics (`src/utils/analytics.ts`, `src/utils/deepAnalytics.ts`), and decision/tournament math (`src/utils/pickerEngine.ts`) pure and framework-free so they stay covered by fast unit tests.
4. **React State Safety**: Never call parent state setters synchronously inside another `setState(prev => ...)` updater function.

## HLTB CSV Parsing & Data Rules

When modifying `src/utils/csvParser.ts` or `src/utils/analytics.ts`, preserve these HLTB export quirks:

- **33-column HLTB schema**: Exact headers include `Custom-1`, `Speed Any%`, `Speed 100%`, and `Review` (not `Review Score`).
- **Multiline quoted fields & stray quotes**: Notes columns contain embedded newlines, and HLTB exports occasionally emit malformed unescaped quotes inside titles (e.g., `"TITLE"",""`). Always keep `parseRawCsvRows` resilient to both.
- **Mutually exclusive primary status**: HLTB exports mark paused games with both `Backlog = "X"` and `Paused = "X"`. Primary status resolution order is `Playing → Paused (unless Retired) → Completed → Retired → Unsure → Backlog → Unsure` so paused games are never double-counted as unstarted backlog.
- **Ratings**: `Review` values of `0` or empty mean unrated (`reviewScore: null`) and must be excluded from score averages and the 10–100 histogram.
- **Durations**: Supports `HHH:MM:SS` strings over 24 hours (e.g., `462:25:00`) and `--` placeholders. When `Progress` is `--`, `effectivePlaytimeSeconds` falls back to the highest logged category (`Main Story`, `Main + Sides`, `Completionist`, `Multi-Player`, `Co-Op`).
- **Partial dates**: Handle `YYYY-MM-00` and `YYYY-00-00` cleanly without invalid `Date` parsing.

## UI & Design System

- **Aesthetic**: Dark retro gaming console hardware interface (`#11141B` background, `#1A1F2B` panels, `#2D364A` hairline borders, `#F5A623` amber-gold primary accent).
- **Typography**: `Chakra Petch` (display headings), `Plus Jakarta Sans` (body/controls), `JetBrains Mono` with `tabular-nums` (metrics, durations, dates).
- **Styling**: Tailwind CSS v4 (`@import "tailwindcss";` in `src/index.css`) with utility classes and semantic `.console-panel`, `.console-slot`, and `.console-scanband` classes. Avoid generic rounded pill spam for static metadata; use clean typographic dot-separated metadata and crisp rectangular buttons/controls.
- **Responsive**: Maintain full usability down to `390px` mobile viewports with zero horizontal page overflow.

## Key Files

| Path | Responsibility |
| --- | --- |
| `src/App.tsx` | Hash routing, synchronous `localStorage` initialization, empty vs. loaded state |
| `src/components/EmptyLibraryView.tsx` | First-visit CSV dropzone & file picker when `localStorage` is empty |
| `src/components/TopBar.tsx` | 3-zone header (Brand / 6 nav views when loaded / Import CSV) + 3×2 mobile nav strip |
| `src/components/OverviewView.tsx` | KPIs, status bar, platform breakdown, rating histogram, currently playing |
| `src/components/TimelinesView.tsx` | Yearly trends, monthly activity grid, 365-day daily heatmap & Day-of-Week finishes, length & playstyle splits |
| `src/components/BacklogView.tsx` | Backlog waiting age, oldest unstarted queue, paused sunk-time table, retirement drop-off |
| `src/components/DeepInsightsView.tsx` | Deep Insights Lab (`#/insights`) with 4 chapter tabs & interactive SVG charts (`src/components/insights/*`) |
| `src/components/NextGameView.tsx` | Head-to-Head Elimination Tournament & Weighted Randomizer + Shortlist sidebar |
| `src/components/LibraryView.tsx` | Searchable, filterable, sortable table for all library entries |
| `src/components/GameInspectorDrawer.tsx` | Slide-over detail viewer for full notes, durations, shortlist/exclude toggles |
| `src/components/ImportCsvModal.tsx` | Replace saved CSV or clear `localStorage` data |
| `src/utils/deepAnalytics.ts` | Pure scatter, quality-of-time, growth curve, heatmap, cohort, concurrency, GOTY & note mining math |
| `src/utils/storage.ts` | `localStorage` keys (`hltb_deck_csv_v1`, `hltb_deck_prefs_v1`) |

## Verification Commands

Always run these before committing or opening a PR:

```bash
npm run lint   # TypeScript check (tsc --noEmit)
npm test       # Unit tests (tsx --test src/utils/hltb.test.ts)
npm run build  # Production Vite build into dist/
```
