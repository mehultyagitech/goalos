# GoalOS — Personal Finance Goal Operating System

> Virtually allocate your money toward the life you want. **Money never moves** — GoalOS only tracks *virtual* allocations of the assets you already own against your goals.

GoalOS is a fully client-side, offline-first Progressive Web App. There is **no backend, no signup, and no tracking** — everything lives in your browser's LocalStorage. Two built-in profiles (**Mehul** and **Hashika**) keep their data in isolated namespaces.

<p align="center"><img src="images/screenshot-dashboard.png" alt="GoalOS dashboard screenshot placeholder" width="720"></p>

---

## ✨ Features

- **Dashboard** — net worth, goal stats, upcoming deadlines, and live charts.
- **Goals** — full CRUD with target, deadline, priority, color, icon, monthly contribution, notes, and animated progress rings.
- **Assets** — 12 asset types (Savings, Cash, FD, RD, Mutual Fund, Stocks, Gold, PPF, EPF, NPS, Crypto, Property) in a sortable, filterable, responsive table.
- **Allocation Engine** — assets fund goals **many-to-many**; allocations can never exceed an asset's value, with a live remaining-balance indicator and stacked allocation bars.
- **Reports** — net-worth projection, asset distribution, goal progress, monthly savings, and a completion-timeline bubble chart (Chart.js, lazy-loaded).
- **Settings** — theme (light / dark / system), currency, export / import (JSON), backup / restore, and reset.
- **Polished UX** — undo-able deletes, confirmation dialogs, toast notifications, keyboard shortcuts, debounced search, sorting, filtering, loading skeletons, and empty/error states.
- **PWA** — installable, works fully offline via a service worker.
- **Theming** — CSS-variable design system with glassmorphism, soft shadows, and dark mode.

## 📸 Screenshots

| Dashboard | Goals | Allocation | Reports |
|-----------|-------|------------|---------|
| `images/screenshot-dashboard.png` | `images/screenshot-goals.png` | `images/screenshot-allocation.png` | `images/screenshot-reports.png` |

_Replace the placeholder paths above with real screenshots._

## ⌨️ Keyboard shortcuts

| Action | Keys |
| --- | --- |
| Focus search | <kbd>/</kbd> |
| New item (on Goals/Assets) | <kbd>n</kbd> |
| Toggle theme | <kbd>t</kbd> |
| Go to Dashboard / Goals / Assets | <kbd>g</kbd> then <kbd>d</kbd> / <kbd>o</kbd> / <kbd>a</kbd> |
| Show shortcuts | <kbd>?</kbd> |

## 🚀 Deploy to GitHub Pages

1. Create a repository and push this folder to it:
   ```bash
   git init
   git add .
   git commit -m "GoalOS MVP"
   git branch -M main
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   ```
2. In the repo, go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source = Deploy from a branch**, **Branch = `main` / `/ (root)`**, and save.
4. Your app will be live at `https://<you>.github.io/<repo>/` in a minute or two.

The included `.nojekyll` file tells GitHub Pages to serve the files as-is. All internal links are relative, so the app works from a repository sub-path.

### Running locally

Because GoalOS uses **ES6 modules**, browsers block them over `file://`. Serve the folder over HTTP with any static server:

```bash
# Python 3
python3 -m http.server 8080
# or Node
npx serve .
```

Then open <http://localhost:8080>.

## 🗂️ Folder structure

```
/
├── index.html            # Login (profile selection)
├── dashboard.html        # Overview
├── goals.html            # Goals CRUD
├── assets.html           # Assets CRUD
├── allocation.html       # Allocation engine
├── reports.html          # Charts
├── settings.html         # Preferences & data
├── about.html            # About
├── 404.html              # Not-found page
├── manifest.json         # PWA manifest
├── service-worker.js     # Offline cache
├── css/                  # theme, base, layout, components, responsive
├── js/                   # ES6 modules (see below)
├── components/           # Reference partials for header/sidebar/footer
├── data/sample-data.json # Importable starter dataset
├── icons/                # SVG app icons
└── images/               # Screenshots
```

### JavaScript modules

| Module | Responsibility |
| --- | --- |
| `app.js` | Bootstrap, auth guard, shell render, page dispatch, shortcuts |
| `storage.js` | LocalStorage, schema versioning, migrations, import/export/backup |
| `utils.js` | Formatting, DOM helpers, finance selectors |
| `ui.js` | Toasts, modals, confirm, states, progress ring, shell |
| `theme.js` | Light/dark/system theme |
| `charts.js` | Lazy Chart.js loader + themed factories |
| `login.js` · `dashboard.js` · `goals.js` · `assets.js` · `allocation.js` · `reports.js` · `settings.js` · `about.js` | Page controllers |

## ☁️ Optional cloud sync (Supabase)

GoalOS is offline-first, but you can optionally sync a profile across devices with a **free Supabase project** — no server code required.

1. Create a free project at [supabase.com](https://supabase.com).
2. In **Project Settings → API**, copy the **Project URL** and **anon public** key.
3. In **SQL Editor**, run the one-time snippet shown in **Settings → Cloud Sync → Setup guide** (creates a `goalos_sync` table with row-level security).
4. In GoalOS, open **Settings → Cloud Sync**, paste the URL + key, choose a **Sync key** (any shared phrase — use the same on every device), and click **Save & test**.
5. Use **Push now / Pull now**, or enable **Auto-sync** to push on every change and pull the latest on load (last-write-wins).

Keys are stored only on your device. The anon key is safe to use in a browser app; the **Sync key** namespaces your rows, so pick something hard to guess for extra privacy.

## 💾 Data & privacy

- Each profile is stored under its own key: `goalos_mehul`, `goalos_hashika`.
- The schema is **versioned** (`SCHEMA_VERSION`) and **auto-migrates** older data on load.
- Changes **autosave** immediately. Nothing ever leaves your device.
- Use **Settings → Export** to back up to a JSON file, and **Import** to restore or move data.

## 🗺️ Roadmap

- Recurring contribution simulation & "what-if" projections
- Multi-currency conversion
- Goal templates and CSV import
- Shared/household mode with per-member allocations
- Cloud sync (opt-in, end-to-end encrypted)

## 📄 License

MIT © GoalOS. See [LICENSE](LICENSE).
