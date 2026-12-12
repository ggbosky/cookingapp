# Cookflow Studio

A personal creative studio for a food creator who makes Instagram Reels and short cooking videos. It covers the whole path from idea → recipe → shotlist → filming → edit → caption & cover → publish → results, in one calm workspace.

- **Local-first.** Everything is stored in your browser (IndexedDB + Origin Private File System). There is no account, no backend and no tracking.
- **Works offline** after the first load (PWA service worker).
- **Works without AI.** A built-in rule-based *Local studio engine* produces shotlists, filming orders, hooks, captions, styling notes and recipe drafts. It is always labelled “Local engine · not AI”.
- **Optional Claude.** Bring your own Anthropic API key (Settings → AI). Data is only sent after you accept a notice that lists exactly what is sent.

> ⚠️ Data in one browser is **not synced** to other devices or browsers. Use Settings → Data & privacy → Export to back up and move your data.

## Modules

| Area | What it does |
| --- | --- |
| Dashboard | Today's filming/editing/publishing, expiring pantry items, recent work, last-30-day results, recommendations computed from your data |
| AI Creative Director | Chat (English or Czech) that reads your library, plans weeks, drafts recipes, creates reels |
| Recipe Studio | Generate drafts from a brief, import from text/photo, cost calculator, price book, substitutions |
| Recipe Library | Grid/list, filters, collections, scaling, unit conversion, cooking mode with timers, wake lock and read-aloud |
| Reel Director | Concept, recipe-specific shotlist with final vs. filming order and setup grouping, storyboard, hooks, caption, cover, footage, publish checklist + ZIP package |
| Filming Mode | Full-screen, keyboard-driven (Space done · R retake · S skip · ←/→ · O order · F fullscreen · N note · P pause) |
| Video Studio | Timeline editor; real 1080×1920 export at 30/60 fps (MP4 where the browser supports it, otherwise WebM) |
| Food Styling & Kitchen | Styling advice per recipe, your props/backgrounds/lights with photos |
| Content Planner | Month / week / agenda / board, drag to reschedule, events, batch-day planner with combined shopping list |
| Inspiration Board | Images, links and notes; convert to recipe, reel, moodboard or plan |
| Media Library | Upload, tag, link to recipes/reels/shots, collections |
| Shopping List & Pantry | From recipes with pantry subtraction, estimated costs, expiry tracking |
| Analytics | Manual results from Instagram Insights, charts, breakdowns, honest observations with sample sizes, growth & goals |
| Experiment Lab | A/B tests linked to recorded results |
| Collaborations | Deal pipeline, deliverables, invoices (printable), printable media kit |
| Settings | Profile, preferences, brand kit + writing-style analysis, AI provider, backup/restore/reset |

## Development

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/
```

Stack: React 19, TypeScript, Vite, Tailwind CSS 4, React Router (hash routing), Dexie (IndexedDB), Zustand, Zod, Motion, Recharts, date-fns, Lucide, dnd-kit, JSZip, vite-plugin-pwa.

## Architecture

```
src/
  app/            router, root error boundary
  components/     ui/ (design-system primitives), shared/ (pickers, media), layout/ (shell, sidebar, palette)
  data/           schema.ts (Zod models + DATA_SCHEMA_VERSION), store.ts (repo + live hooks),
                  storage/ (StorageAdapter + FileStore), migrations.ts, demoCleanup.ts (removes sample records from older versions)
  ai/             AIProvider interface; local/ (rule-based engine); anthropic.ts (optional Claude)
  services/       recipes, reels, media, backup — side-effectful operations used by features
  lib/            pure helpers: units, parsing, shopping, filming order, batch planning, analytics
  features/       one folder per module
```

- **Storage abstraction.** UI code only uses `repo` / `useTable` / `useRow` (`src/data/store.ts`), which sit on a `StorageAdapter` interface (`src/data/storage/types.ts`). The Dexie adapter is one implementation; a desktop build can swap in a filesystem/SQLite adapter without touching features. Binary files go through `FileStore` (OPFS with IndexedDB fallback).
- **Schema versioning.** Every record is validated with Zod. Backups carry `schemaVersion`; `src/data/migrations.ts` upgrades older data on import. Invalid records are reported and skipped, never written.
- **AI providers.** Features call the `AIProvider` interface (`src/ai/types.ts`). `localProvider` never leaves the device; `AnthropicProvider` is used only when a key is saved *and* consent is accepted. The API key lives in the local database only: it is never bundled, never in a URL, and stripped from every export.

## Deploying to GitHub Pages

1. Push to `main`. The workflow in `.github/workflows/deploy.yml` builds and deploys `dist/`.
2. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. The app uses hash routing and a relative base (`./`), so it works at `https://<user>.github.io/<repo>/` without extra configuration.

### Custom domain

1. Add a repository variable **`CUSTOM_DOMAIN`** (Settings → Secrets and variables → Actions → Variables), e.g. `studio.example.com`. The workflow writes it to `dist/CNAME`.
2. At your DNS provider add a `CNAME` record for `studio` pointing to `<user>.github.io` (or `A`/`AAAA` records for an apex domain, per GitHub's docs).
3. In **Settings → Pages** enter the domain and enable **Enforce HTTPS**.

Optional: set `VITE_BASE_PATH` (repository variable) if you ever need an absolute base path.

No secrets are needed to build or deploy. Never add an API key to the repository or build environment — users enter their own key in the app.

## Desktop roadmap

The app is built to be wrapped later (Tauri or Electron):

- Relative base path and hash routing already work from `file://`.
- Replace `dexieAdapter` with a native adapter (SQLite) and `FileStore` with direct filesystem access to keep large video files outside the browser quota.
- Keep the API key in the OS keychain instead of the local database.
- Native export (FFmpeg) can replace MediaRecorder for faster-than-real-time renders.

## Privacy

- No analytics, cookies or third-party requests at runtime (fonts are bundled).
- Files you import stay in this browser. Nothing is uploaded unless you use an AI feature with Claude enabled and accepted the data notice; images are sent only if you also allowed it and attached them yourself.
- Settings → Data & privacy offers JSON/ZIP export, validated restore (merge or replace) and **Delete all data**.

## Demo content

The app ships without demo content: every number starts at zero and fills from your own records. Sample records left over from older versions (marked `isDemo`) are removed once on start, or from Settings → Data.

## Desktop app (Windows)

`npm run build && npm run desktop` packages the same build as a standalone Windows app (Electron) and zips it to `dist/download/CookflowStudio-Windows-x64.zip`. The deploy workflow does this on every push, so the ZIP is served next to the website and the app shows a **Download for Windows** button.

- `desktop/main.cjs` — the shell: loads the bundled build from a private `app://` scheme, page has no Node access (context isolation + sandbox), only camera/microphone/clipboard/full-screen permissions, external links open in the system browser.
- Data lives in `%APPDATA%\Cookflow Studio`, separate from the browser version; move it with backup/restore.
- The `.exe` is not code-signed, so Windows SmartScreen asks once (More info → Run anyway).
- `npm run desktop -- --platform=linux` builds a Linux variant (used for automated testing).
