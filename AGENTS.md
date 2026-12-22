# AGENTS.md — Ledger Project

Agent instructions for anyone (human or AI) working on this codebase.
Read this before writing a single line.

---

## What this project is

A personal finance dashboard for one user, running entirely in the browser.
There is no server, no backend, no authentication, no deployment pipeline.
Data lives in **IndexedDB** via the `idb` library. The app parses
**Webster Bank CSV exports** and provides browsing, categorization, and
spending charts.

Because this is a local-only personal tool, the priority order is:

1. **Correctness** — data must never be corrupted or silently lost
2. **Clarity** — code should be easy to read and change
3. **Good craft** — we care about quality even for personal tools
4. Accessibility and performance are secondary (still worth doing right, just
   not the primary constraint)

---

## Tech stack — do not deviate without discussion

| Layer       | Choice                          | Notes                                 |
| ----------- | ------------------------------- | ------------------------------------- |
| Framework   | **Svelte 4**                    | No SvelteKit — plain Vite + Svelte    |
| Build       | **Vite 5**                      | `vite.config.js` at root              |
| Package mgr | **pnpm**                        | Never use npm or yarn                 |
| Persistence | **IndexedDB via `idb`**         | No localStorage, no server, no SQLite |
| CSV parsing | **PapaParse**                   | Wrapper lives in `src/lib/csv.js`     |
| Charts      | **Chart.js 4**                  | Wrapped in Svelte components          |
| Styling     | **Scoped `<style>` + CSS vars** | No Tailwind, no CSS-in-JS, no modules |
| Language    | **JavaScript (ES modules)**     | No TypeScript                         |

If a task seems to require a new dependency, ask first. The bar is high —
the project currently has exactly four runtime dependencies.

---

## Repository layout

```
ledger/
├── index.html                   Entry point
├── vite.config.js
├── package.json                 Scripts documented below
├── AGENTS.md                    ← you are here
├── README.md                    User-facing docs
├── scripts/
│   ├── clean.js                 Deletes dist/
│   └── reset-database.js              Prints IndexedDB wipe instructions
└── src/
    ├── main.js                  Mounts App
    ├── app.css                  Global tokens & resets ONLY
    ├── App.svelte               Root shell — routing only
    ├── lib/
    │   ├── database.js                ALL IndexedDB operations
    │   ├── csv.js               PapaParse wrapper
    │   └── format.js            usd(), MONTHS, monthName()
    ├── stores/
    │   ├── nav.js               view store + navigate()
    │   └── data.js              All app state, derived stores, DB actions
    └── components/
        ├── layout/
        │   ├── Header.svelte    Title + live summary stats
        │   └── Sidebar.svelte   Nav + year/month filters
        ├── views/
        │   ├── Dashboard.svelte     KPIs, charts, top merchants
        │   ├── Transactions.svelte  Table, search, inline tagging
        │   ├── Categories.svelte    CRUD for categories
        │   ├── Merchants.svelte     CRUD for merchants
        │   ├── Recurring.svelte     Table, KPIs, recurring transactions
        │   └── Uploads.svelte       Drop zone + upload history
        └── charts/
            ├── SpendingByMonth.svelte     Bar chart (Chart.js)
            └── SpendingByCategory.svelte  Doughnut chart (Chart.js)
```

Do not create files outside this structure without a good reason.
New views go in `components/views/`, new charts in `components/charts/`,
new utility functions in `src/lib/`.

---

## Data architecture

### IndexedDB schema (DB name: `ledger`, version: 1)

| Store          | Key           | Indexes                                               |
| -------------- | ------------- | ----------------------------------------------------- |
| `transactions` | autoincrement | `by_date`, `by_type`, `by_upload`                     |
| `categories`   | autoincrement | `by_name` (unique)                                    |
| `merchants`    | autoincrement | `by_name` (unique)                                    |
| `tags`         | autoincrement | `by_tx`, `by_category`, `by_tx_cat` (unique compound) |
| `uploads`      | autoincrement | —                                                     |

**The only place that talks to IndexedDB is `src/lib/database.js`.**
Components never import from `database.js` directly — they use `src/stores/data.js`.

### Transaction shape (after `normalizeRow`)

```js
{
  id,            // assigned by IDB
  uploadId,      // FK → uploads.id
  date,          // raw string from CSV e.g. "1/2/2025"
  year,          // number e.g. 2025
  month,         // number 1–12
  type,          // "DEBIT" | "CREDIT"
  description,   // string
  amount,        // always positive (Math.abs of raw value)
  debit,         // raw negative number or 0
  credit,        // raw positive number or 0
  checkNumber,   // string | null
  balance,       // running balance
  refNo,         // string | null
  merchantId,    // string | null
}
```

If a new CSV column needs to be added, update **only** `normalizeRow()` in
`data.js`. Do not change the IDB schema unless absolutely necessary — a schema
version bump requires a migration in `database.js`.

### Merchant categories

A transaction has at most one category. A category set on the transaction
takes precedence over its merchant's `categoryId`. Inherited categories are
computed in the `effectiveTags` store in `data.js`, never copied into the `tags`
store. Display, filtering, sorting and totals must read `effectiveTags`; tag
editing reads `directTags`.

### Transfers

`src/lib/transfers.js` holds the only transfer rule. Loaded transactions have
type `DEBIT`, `CREDIT` or `TRANSFER`; IndexedDB keeps the bank's original type.
A transaction's optional `transferOverride` (true/false) beats the rules.
Charts and summaries read `reportTxs`, which leaves transfers out unless the
user includes them. The transaction list reads `filteredTxs`.

### Recurring items

The `recurring` store (schema v6) holds what the user confirmed or dismissed:
`{ id, merchantId, status, amount, frequency, dueDate? }`, one per merchant.
Hand-added items have `merchantId: null` plus `name` and `kind`
(`bill` or `income`). Due dates are computed, not stored. Merging or
deleting merchants must keep it consistent. Detection results are not stored.

### Accounts

The `accounts` store (schema v7) holds `{ id, name, kind, mapping?, invert? }`,
where `kind` is `checking` or `credit`. Transactions and uploads carry an
`accountId`. Duplicate detection is per account. Only checking balances feed the
forecast. `classify` needs the accounts to pair card payments as transfers.

### Reactivity contract

```
IndexedDB  ←→  database.js  ←→  data.js stores  ←→  components
```

- **Read path:** components subscribe to Svelte stores (`$transactions`,
  `$filteredTxs`, etc.). Never read directly from IDB in a component.
- **Write path:** components call action functions exported from `data.js`
  (`importCSV`, `addCategory`, `tagTx`, etc.). These write to IDB and then
  call `loadAll()` or a targeted store update to keep stores in sync.
- `loadAll()` is the full refresh. It is acceptable to call after any write
  since the dataset is small (personal bank account, ~1–2k rows/year).

---

## Design system

All design tokens are CSS custom properties defined in `src/app.css`.
Use them. Do not hardcode colors or spacing values.

### Color palette

| Variable          | Value     | Semantic meaning         |
| ----------------- | --------- | ------------------------ |
| `--ink`           | `#1a1612` | Primary text             |
| `--ink-muted`     | `#5a5248` | Secondary text, labels   |
| `--ink-faint`     | `#9a9490` | Tertiary, placeholders   |
| `--paper`         | `#f5f0e8` | Page background          |
| `--paper-warm`    | `#ede7d9` | Sidebar, header, card bg |
| `--paper-rule`    | `#d9d1c3` | Table rows, hover states |
| `--rule`          | `#c8bfb0` | Borders, dividers        |
| `--accent-debit`  | `#8b2e1a` | Outflows (red-brown)     |
| `--accent-credit` | `#1a5c38` | Inflows (deep green)     |
| `--accent-tag`    | `#2a4a7f` | Categories, navy         |
| `--accent-hi`     | `#c17f2a` | Highlight, amber         |

### Spacing scale

`--s1` (4px) → `--s2` (8px) → `--s3` (12px) → `--s4` (16px) →
`--s5` (24px) → `--s6` (32px) → `--s7` (48px) → `--s8` (64px)

### Typography

- `--font-display`: DM Serif Display — headings, KPI values, display text
- `--font-mono`: DM Mono — all body text, data, labels, inputs, buttons

The app has an intentional "aged ledger paper" aesthetic. Keep new UI
consistent with it. When in doubt, look at an existing view.

### Component style rules

- All styles are **scoped** inside `<style>` in the `.svelte` file
- Global utility classes (`.debit`, `.credit`, `.muted`, `.faint`) are in
  `app.css` — use them freely
- Never use `!important`
- Never use `px` values outside the spacing scale without comment
- Border radius is always `var(--radius)` (3px) — this is intentionally flat

---

## Available pnpm scripts

| Script                | Command                          | What it does                    |
| --------------------- | -------------------------------- | ------------------------------- |
| `pnpm dev`            | `vite`                           | Dev server on :5173, auto-opens |
| `pnpm build`          | `vite build`                     | Production build → `dist/`      |
| `pnpm preview`        | `vite preview --open`            | Serve production build locally  |
| `pnpm check`          | `svelte-check`                   | Svelte lint / diagnostics       |
| `pnpm clean`          | `node scripts/clean.js`          | Delete `dist/`                  |
| `pnpm reset-database` | `node scripts/reset-database.js` | Print IDB wipe instructions     |
| `pnpm lint`           | `eslint`                         | Lint JS and Svelte              |
| `pnpm format`         | `prettier`                       | format JS and Svelte            |

Run `pnpm check` after any non-trivial change to catch Svelte issues before
testing in the browser.

Run `pnpm format` and `pnpm lint` after any code change to a `.svelte` or `.js` file

When checking build errors use `pnpm build` instead of `pnpm dev` or check for an active dev server first.

---

## CSV format

The app is built for **Webster Bank** CSV exports. Column names are exact:

```
Date, ReferenceNo., Type, Description, Debit, Credit, CheckNumber, Balance
```

- `Debit` values are negative numbers (e.g. `-85.60`)
- `Credit` values are positive
- `Type` is `"DEBIT"` or `"CREDIT"` (uppercase in the file)

If support for other bank formats is needed in the future, the right place
to handle it is `normalizeRow()` in `data.js` — not anywhere else.

---

## Rules for agents

### Always do

- **Read the file you are editing before editing it.** Never assume content.
- **Follow the existing pattern** in the nearest similar file. Consistency
  beats cleverness.
- **Use the store layer.** Components talk to `data.js`, not `database.js`.
- **Preserve the `loadAll()` contract.** After any write, stores must reflect
  the new state. Either call `loadAll()` or update the specific store.
- **Keep `database.js` pure.** It only does IDB operations. No business logic,
  no formatting, no Svelte imports.
- **Use CSS variables.** Every color and spacing value should trace back to
  `app.css`.
- **Name new components consistently:** PascalCase files, one component per
  file, co-located `<style>`.

### Never do

- Do not install new dependencies without flagging it first and getting
  confirmation. Four runtime deps is a feature, not a limitation to fix.
- Do not use `localStorage` or `sessionStorage`. IndexedDB is the data layer.
- Do not write to `database.js` from a component. Always go through `data.js`.
- Do not add a router library. Routing is a single `writable` in `nav.js`.
- Do not add a backend, server, or API. This app is intentionally client-only.
- Do not change the IDB schema version without a full migration path in
  `database.js` (the `upgrade` callback handles versioned upgrades).
- Do not add a component to `components/ui/` without a clear reuse case —
  the folder exists for future shared primitives but is intentionally empty.
- Do not use TypeScript. The project is plain JS.
- Do not break the existing naming convention for CSV columns in `normalizeRow`.
  Other code depends on the normalized shape.

### When adding a new view

1. Create `src/components/views/MyView.svelte`
2. Add the route value to the comment in `src/stores/nav.js`
3. Import and wire it in `src/App.svelte` (the `{#if}` block)
4. Add a nav button in `src/components/layout/Sidebar.svelte`

### When adding a new chart

1. Create `src/components/charts/MyChart.svelte`
2. Accept data via props — do not subscribe to stores inside chart components
3. Use `onMount` / `onDestroy` to manage the Chart.js lifecycle
4. Wrap the canvas in a `<div class="wrap">` with an explicit `height`

### When modifying the IDB schema

- Bump `DB_VERSION` in `database.js`
- Add a new `else if (oldVersion < N)` block inside `upgrade()` to migrate
  existing data rather than wiping it
- Document what changed and why in a comment above the version bump

---

## Scope boundaries

This project does **not** and **should not** include:

- Multi-user support
- Cloud sync or export to external services
- Budget planning / goal setting (not yet — raise it as a feature discussion)
- Mobile layout optimization
- Any form of authentication
- Automated category rules / ML classification (out of scope for now; the
  single manual category per merchant is the one exception)
- Importing from formats other than Webster Bank CSV (raise first)

If a task would require crossing one of these boundaries, stop and flag it
rather than implementing a workaround.
