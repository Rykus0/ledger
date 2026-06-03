# Ledger

A local personal finance dashboard. Runs entirely in the browser — no server, no database setup. Data lives in IndexedDB.

## Quick start

```bash
pnpm install
pnpm dev          # opens http://localhost:5173
```

## Scripts

| Command          | What it does                            |
|------------------|-----------------------------------------|
| `pnpm dev`       | Start Vite dev server (auto-opens app)  |
| `pnpm build`     | Build for production into `dist/`       |
| `pnpm preview`   | Serve the production build locally      |
| `pnpm check`     | Svelte type / lint check                |
| `pnpm clean`     | Delete `dist/`                          |
| `pnpm reset-db`  | Print instructions to wipe IndexedDB    |

## CSV format

The app expects Webster Bank CSV exports with these columns:

```
Date, ReferenceNo., Type, Description, Debit, Credit, CheckNumber, Balance
```

Upload files via the **Data / Uploads** view. Multiple files can be uploaded and individually removed.

## Project structure

```
src/
  lib/
    db.js          IndexedDB layer (idb)
    csv.js         PapaParse wrapper
    format.js      Currency / date helpers
  stores/
    nav.js         Active view store
    data.js        All app state + DB actions
  components/
    layout/
      Header.svelte
      Sidebar.svelte
    views/
      Dashboard.svelte
      Transactions.svelte
      Categories.svelte
      Uploads.svelte
    charts/
      SpendingByMonth.svelte
      SpendingByCategory.svelte
  App.svelte
  main.js
  app.css
scripts/
  clean.js
  reset-db.js
```

## Resetting data

Open the browser console and run:
```js
indexedDB.deleteDatabase('ledger'); location.reload();
```
Or use DevTools → Application → IndexedDB → right-click → Delete database.
