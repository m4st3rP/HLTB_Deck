# HLTB Deck

A 100% client-side, GitHub Pages-hostable analytics dashboard and next-game decision studio for [HowLongToBeat](https://howlongtobeat.com/) CSV exports, styled as a retro gaming console interface.

## Privacy & Local Persistence

- **Zero preloaded data**: No personal library data is bundled in the repository or deployed site.
- **100% local parsing**: Your CSV is parsed entirely in the browser—nothing is uploaded to any server.
- **Saved across visits**: After importing your CSV, the dataset plus your shortlist, exclusions, randomizer weights, and tournament history are stored in `localStorage` so they reload automatically next time. You can update or clear saved data anytime via **Import CSV**.

## Features

- **Memory Card Overview**: Total playtime, completion vs. retirement rate, mutually exclusive status breakdown, platform breakdown (by game count, hours, or finish rate), review score distribution (10–100, excluding unrated `0` entries), top-rated favorites, and currently playing slots.
- **Playtime & Completion Timelines**: Yearly completions, hours, and average score trends (2020+ recent view or all years), interactive monthly rhythm calendar, 365-day daily completion heatmap with Day-of-Week finish breakdown, completion length buckets, and playstyle split.
- **Backlog Age & Paused Diagnostics**: Waiting-time distribution for unstarted backlog games, oldest unstarted queue, paused sunk-time leaderboard (sortable by hours invested or time on hold), and retirement drop-off pattern.
- **Deep Insights Lab**: Interactive Playtime × Score scatter plot, Quality of Time Invested, Length vs. Rating Sweet Spot, Completed vs. Retired Score Comparison, Playstyle Rating Matrix, Cumulative Lifetime Growth curve, All-Time Seasonal Streaks, Campaign Pace & Intensity, Playtime Concentration & Marathon Leaderboard, Solo vs. Social & Speedrun Spotlight, Added-Year Cohort Survival, Backlog Burn Rate, Shelf-to-Start Wait Insights, Multitasking/Concurrency analysis, Platform Era Shift, Storefront Breakdown, Personal GOTY & Year's Boss timeline, Hall of Completion Milestones, Replays & Multi-Entry titles, and Notes/Retirement Reason mining.
- **Next-Game Decision Studio**:
  - **Head-to-Head Elimination Tournament**: Single-elimination brackets (8 / 16 / 32 / All) across Backlog and/or Paused games with keyboard shortcuts (`←` / `1`, `→` / `2`, `Z` to undo), champion path summary, and recent winners log.
  - **Weighted Randomizer**: Filter by pool, platform, logged progress, or keyword, then tune transparent weights for Paused Priority, Backlog Age Bias, and Sunk-Time Boost with live probability previews, Exclude & Reroll, and Shortlist pinning.
- **Searchable Library & Notes Drawer**: Full-text search across titles, platforms, and multi-line notes, multi-facet filters, sortable columns, and a slide-over inspector drawer displaying all logged notes and durations.

## Exporting Your CSV from HowLongToBeat

1. Sign in to HowLongToBeat and open your **Profile / Account** settings.
2. Export your game list as CSV (`HLTB_Games_*.csv`).
3. Open **HLTB Deck** and drag-and-drop the `.csv` file onto the import slot (or click **Select CSV File**).

## Local Development

Requires **Node.js 22+**.

```bash
npm install
npm run dev      # Start local dev server on http://localhost:3000
npm run lint     # TypeScript typecheck (tsc --noEmit)
npm test         # Run parser, analytics, and picker unit tests
npm run build    # Build static site into dist/
npm run preview  # Preview production build locally
```

## Deploying to GitHub Pages

This repository includes `.github/workflows/deploy.yml`, which automatically runs typechecks, unit tests, builds `dist/` with relative asset paths (`base: './'`), and publishes to GitHub Pages on every push to `main`.

### One-Time Repository Setup

1. Push this repository to GitHub with `main` as your default branch.
2. Open **Settings → Pages** in your GitHub repository.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Push to `main` (or trigger the workflow manually from the **Actions** tab) to publish.

## Project Structure

```text
.
├── .github/workflows/deploy.yml  # CI build, test, and GitHub Pages deploy
├── src/
│   ├── components/               # Dashboard views, modals, drawer, empty state
│   ├── types/hltb.ts             # Domain types for parsed games, analytics & picker
│   ├── utils/
│   │   ├── csvParser.ts          # Resilient RFC 4180 HLTB CSV parser
│   │   ├── analytics.ts          # Pure library analytics & timeline aggregations
│   │   ├── deepAnalytics.ts      # Pure deep insights, cohorts, concurrency & heatmap math
│   │   ├── pickerEngine.ts       # Filtering, weighted odds & tournament bracket engine
│   │   ├── storage.ts            # localStorage persistence for CSV & preferences
│   │   └── hltb.test.ts          # Unit tests (node:test via tsx)
│   ├── App.tsx                   # Hash-routed static application shell
│   └── index.css                 # Tailwind v4 theme tokens & retro console styles
└── vite.config.ts                # Vite config (base: './' for subpath hosting)
```
