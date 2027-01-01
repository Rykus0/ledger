import { writable, derived, get } from 'svelte/store';
import {
  getTransactions,
  getCategories,
  getAllTags,
  getUploads,
  insertTransactions,
  logUpload,
  deleteUpload as databaseDeleteUpload,
  addCategory as databaseAddCategory,
  deleteCategory as databaseDeleteCategory,
  updateCategory as databaseUpdateCategory,
  tagTransaction as databaseTag,
  untagTransaction as databaseUntag,
  getMerchants,
  addMerchant as databaseAddMerchant,
  updateMerchant as databaseUpdateMerchant,
  setMerchantCategory as databaseSetMerchantCategory,
  deleteMerchant as databaseDeleteMerchant,
  restoreMerchant as databaseRestoreMerchant,
  mergeMerchants as databaseMergeMerchants,
  updateTransactionMerchant,
  clearAll,
  readAll,
  getRecurring,
  getAccounts,
  saveAccount as databaseSaveAccount,
  deleteAccount,
  setUploadAccount,
  setTransferOverride,
  saveRecurring,
  deleteRecurring,
  replaceAll,
  resetDatabase,
} from '../lib/database.js';
import { classify, countable } from '../lib/transfers.js';
import { serializeBackup } from '../lib/backup.js';
import { navigate, saveState, restored } from './nav.js';
import { extractMerchant, merchantNameKey } from '../lib/parse.js';
import { inferCategoryId } from '../lib/categorization.js';

export const transactions = writable([]); // Initialize with empty array to ensure iterability
export const categories = writable([]);
export const topLevelCategories = derived(categories, ($categories) =>
  $categories
    .filter((category) => category.parentId == null)
    .toSorted((a, b) => a.name.localeCompare(b.name))
);
export const subcategories = derived(categories, ($categories) =>
  $categories
    .filter((category) => category.parentId != null)
    .toSorted((a, b) => a.name.localeCompare(b.name))
);
export const merchants = writable([]);
export const recurring = writable([]);
export const accounts = writable([]);
export const filterAccounts = writable([]); // account ids, [] for All
export const tags = writable([]); // [{ id, txId, categoryId }]
export const uploads = writable([]);
// Stops "no data" messages flashing before the first load finishes
export const loaded = writable(false);

export const alerts = writable([]);

export function setAlert(alert) {
  alerts.update((current) => [
    ...current.filter((item) => item.key !== alert.key),
    alert,
  ]);
}

export function dismissAlert(key) {
  alerts.update((current) => current.filter((item) => item.key !== key));
}

export function clearAlert(key) {
  dismissAlert(key);
}

export function reportDatabaseError(error) {
  const isVersionError = error?.name === 'VersionError';
  const isQuotaError =
    error?.name === 'QuotaExceededError' ||
    error?.name === 'NS_ERROR_DOM_QUOTA_REACHED';
  const isBlockedError =
    error?.name === 'SecurityError' || error?.name === 'InvalidStateError';

  let title = 'Ledger could not load the database';
  let message = error?.message || 'An unknown database error occurred.';
  let actions = [
    {
      label: 'Retry',
      handler: () => loadAll(),
    },
  ];

  if (isVersionError) {
    title = 'The database is from a newer version of Ledger';
    message =
      'This copy of Ledger is too old for the saved database. Reload to load the latest app, or downgrade the database if you cannot upgrade.';
    actions = [
      {
        label: 'Reload latest app',
        handler: () => globalThis.location?.reload(),
      },
      {
        label: 'Delete database',
        handler: () => purgeDatabase(),
      },
    ];
  } else if (isQuotaError) {
    title = 'There is not enough browser storage';
    message =
      'Free some browser storage, then retry. If the database is damaged, you can purge it and start again.';
    actions.push({
      label: 'Purge data',
      handler: () => purgeDatabase(),
    });
  } else if (isBlockedError) {
    title = 'Browser storage is blocked';
    message =
      'Allow this site to store data in your browser, then retry. If storage remains unavailable, purge the database and start again.';
    actions.push({
      label: 'Purge data',
      handler: () => purgeDatabase(),
    });
  } else {
    actions.push({
      label: 'Purge data',
      handler: () => purgeDatabase(),
    });
  }

  setAlert({
    key: 'database',
    tabs: [
      'dashboard',
      'transactions',
      'categories',
      'merchants',
      'uploads',
      'recurring',
      'compare',
    ],
    title,
    message,
    actions,
  });
}

export async function purgeDatabase() {
  if (
    !globalThis.confirm?.(
      'Purge all Ledger data and start again? This permanently deletes the database and cannot be undone.'
    )
  ) {
    return;
  }
  await resetDatabase();
  globalThis.location?.reload();
}

export const alertTabs = derived(alerts, ($alerts) => {
  const tabs = new Set();
  for (const alert of $alerts) {
    for (const tab of alert.tabs) tabs.add(tab);
  }
  return tabs;
});

// One direct category per transaction. Older data may hold several rows for one
// transaction; the most recently added (highest id) wins.
export const directTags = derived(tags, ($tags) => [
  ...new Map(
    $tags.toSorted((a, b) => a.id - b.id).map((t) => [t.txId, t])
  ).values(),
]);

// The category that applies to each transaction: its own, otherwise its
// merchant's. Inherited ones are computed, never stored. Read this for display,
// filtering and totals.
export const effectiveTags = derived(
  [directTags, transactions, merchants],
  ([$direct, $txs, $merchants]) => {
    const categoryOf = new Map($merchants.map((m) => [m.id, m.categoryId]));
    const assigned = new Set($direct.map((t) => t.txId));
    const inherited = [];
    for (const tx of $txs) {
      const categoryId = categoryOf.get(tx.merchantId);
      if (categoryId && !assigned.has(tx.id)) {
        inherited.push({ txId: tx.id, categoryId });
      }
    }
    return [...$direct, ...inherited];
  }
);

// Filter selection - now arrays for multi-select (empty array means "All")
export const filterYear = writable([]); // [2025] or [] for All

// Years present in the data, newest first
export const availableYears = derived(transactions, ($txs) =>
  [...new Set($txs.map((tx) => tx.year).filter(Boolean))].toSorted(
    (a, b) => b - a
  )
);
export const filterMonth = writable([]); // [1] or [] for All
export const searchQuery = writable('');

// Category filter store - single value still OK since categories are typically one at a time
export const filterCategory = writable(null);

// Merchant filter store - single value
export const filterMerchant = writable(null);

// ── Sort state stores (one per column) ───────────────────────────────
export const sortColumn = writable('date'); // 'date' | 'description' | ...
export const sortDirection = writable('asc'); // 'asc' | 'desc'

// Derived: transactions after filters
// Every filter except year and month, for views that pick their own dates
export const undatedTxs = derived(
  [
    transactions,
    filterCategory,
    filterMerchant,
    effectiveTags,
    categories,
    searchQuery,
    filterAccounts,
  ],
  ([$txs, $category, $merchant, $tags, $categories, $q, $accounts]) => {
    const q = $q.toLowerCase();
    return $txs.filter((tx) => {
      // Category filter
      if ($category === 'uncategorized') {
        if (!isUncategorized(tx.id, $tags)) return false;
      } else if (
        $category &&
        !hasCategoryId(tx.id, $category.id, $tags, $categories)
      ) {
        return false;
      }

      if ($accounts.length > 0 && !$accounts.includes(tx.accountId))
        return false;

      // Merchant filter
      if ($merchant && tx.merchantId !== $merchant.id) return false;

      // Search filter
      if (q && !tx.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }
);

export const filteredTxs = derived(
  [undatedTxs, filterYear, filterMonth],
  ([$txs, $year, $month]) =>
    $txs.filter(
      (tx) =>
        ($year.length === 0 || $year.includes(tx.year)) &&
        ($month.length === 0 || $month.includes(tx.month))
    )
);

export const hasActiveFilters = derived(
  [
    filterYear,
    filterMonth,
    filterCategory,
    filterMerchant,
    searchQuery,
    filterAccounts,
  ],
  ([$year, $month, $category, $merchant, $query, $accounts]) =>
    $accounts.length > 0 ||
    $year.length > 0 ||
    $month.length > 0 ||
    $category !== null ||
    $merchant !== null ||
    $query !== ''
);

export function clearFilters() {
  filterYear.set([]);
  filterMonth.set([]);
  filterCategory.set(null);
  filterMerchant.set(null);
  searchQuery.set('');
  filterAccounts.set([]);
}

const byId = (store, id) => get(store).find((r) => r.id === id) ?? null;

const snapshotFilters = () => {
  const category = get(filterCategory);
  return {
    year: get(filterYear),
    month: get(filterMonth),
    category: category === 'uncategorized' ? category : (category?.id ?? null),
    merchant: get(filterMerchant)?.id ?? null,
    query: get(searchQuery),
    accounts: get(filterAccounts),
  };
};

// Back and forward across a drill-down restore the filters each side had
restored.subscribe((saved) => {
  if (!saved) return;
  filterYear.set(saved.year);
  filterMonth.set(saved.month);
  filterCategory.set(
    saved.category === 'uncategorized'
      ? saved.category
      : byId(categories, saved.category)
  );
  filterMerchant.set(byId(merchants, saved.merchant));
  searchQuery.set(saved.query);
  filterAccounts.set(saved.accounts);
});

// The merchant, category or month whose transactions are open over the page
export const drill = writable(null);
export const drillDown = (target) => drill.set(target);

// Leave the page for the full list, on top of any filters already set
export function openInTransactions({ merchantId, categoryId, month }) {
  drill.set(null);
  saveState(snapshotFilters());
  if (merchantId) filterMerchant.set(byId(merchants, merchantId));
  if (categoryId) filterCategory.set(byId(categories, categoryId));
  if (month) filterMonth.set([month]);
  navigate('transactions', snapshotFilters());
}

// Charts and summaries read this; the transaction list reads filteredTxs
export const includeTransfers = writable(false);
export const reportTxs = derived(
  [filteredTxs, includeTransfers],
  ([$txs, $include]) => countable($txs, $include)
);

export const totalMonths = derived([reportTxs], ([$txs]) => {
  const months = new Set();

  for (const tx of $txs) {
    const d = new Date(tx.date);
    months.add(`${d.getMonth() + 1}/${d.getFullYear()}`);
  }

  return months.size;
});

// Derived: transactions after filters AND sorting

export const sortedTxs = derived(
  [
    filteredTxs,
    sortColumn,
    sortDirection,
    merchants,
    categories,
    effectiveTags,
  ],
  ([$txs, $column, $direction, $merchants, $categories, $tags]) => {
    const compare = comparator($column, $merchants, $categories, $tags);
    const sign = $direction === 'desc' ? -1 : 1;
    return $txs.toSorted((a, b) => sign * compare(a, b));
  }
);

// Ascending comparator for a column (used by derived store)
function comparator(column, merchants, categories, tags) {
  switch (column) {
    case 'description': {
      return (a, b) => a.description.localeCompare(b.description);
    }
    case 'amount': {
      return (a, b) => a.amount - b.amount;
    }
    case 'merchant': {
      const names = new Map(merchants.map((m) => [m.id, m.name]));
      const nameOf = (tx) => names.get(tx.merchantId) ?? '';
      return (a, b) => nameOf(a).localeCompare(nameOf(b));
    }
    case 'tags': {
      const names = new Map(categories.map((c) => [c.id, c.name]));
      const labelOf = (tx) =>
        getTxTags(tx.id, tags)
          .map((id) => names.get(id) ?? '')
          .toSorted((x, y) => x.localeCompare(y))
          .join(',');
      return (a, b) => labelOf(a).localeCompare(labelOf(b));
    }
    default: {
      return (a, b) => new Date(a.date) - new Date(b.date);
    }
  }
}

// Derived: summary stats for filtered set
export const summary = derived(reportTxs, ($txs) => {
  let debits = 0,
    credits = 0;
  for (const tx of $txs) {
    if (tx.type === 'DEBIT') debits += Math.abs(tx.amount);
    if (tx.type === 'CREDIT') credits += Math.abs(tx.amount);
  }
  return { debits, credits, net: credits - debits, count: $txs.length };
});

const reselect = (records) => (selected) =>
  records.find((r) => r.id === selected?.id) ?? null;

// ── Load everything from IndexedDB ──────────────────────────────────
export async function loadAll() {
  try {
    const [txs, cats, tgs, ups, mercs] = await Promise.all([
      getTransactions(),
      getCategories(),
      getAllTags(),
      getUploads(),
      getMerchants(),
    ]);
    const accts = await getAccounts();
    accounts.set(accts);
    filterAccounts.update((selected) =>
      selected.filter((id) => accts.some((a) => a.id === id))
    );
    const categorized = await backfillAutomaticCategories({
      transactions: txs,
      categories: cats,
      tags: tgs,
      merchants: mercs,
    });

    transactions.set(classify(categorized.transactions, accts));
    categories.set(cats);
    tags.set(categorized.tags);
    uploads.set(ups);
    merchants.set(categorized.merchants);
    recurring.set(await getRecurring());

    // A selected year with no data left would hide everything with no chip to clear it
    const years = new Set(txs.map((tx) => tx.year));
    filterYear.update((selected) => selected.filter((y) => years.has(y)));

    // Records are new objects after a reload; drop selections that were removed
    filterMerchant.update(reselect(mercs));
    filterCategory.update((selected) =>
      selected === 'uncategorized' ? selected : reselect(cats)(selected)
    );
    clearAlert('database');
    loaded.set(true);
  } catch (error) {
    loaded.set(false);
    reportDatabaseError(error);
    throw error;
  }
}

export async function setTransfer(txId, override) {
  await setTransferOverride(txId, override);
  transactions.set(classify(await getTransactions(), get(accounts)));
}

// ── Accounts ─────────────────────────────────────────────────────────
export async function saveAccount(account) {
  const id = await databaseSaveAccount(account);
  await loadAll(); // the account kind affects which rows are transfers
  return id;
}

export async function removeAccount(id) {
  await deleteAccount(id);
  await loadAll();
}

export async function moveUpload(uploadId, accountId) {
  await setUploadAccount(uploadId, accountId);
  await loadAll();
}

// ── Recurring items ──────────────────────────────────────────────────
export async function saveRecurringItem(item) {
  await saveRecurring(item);
  recurring.set(await getRecurring());
}

export async function removeRecurringItem(id) {
  await deleteRecurring(id);
  recurring.set(await getRecurring());
}

// ── Backup ───────────────────────────────────────────────────────────
export async function createBackup() {
  return serializeBackup(await readAll());
}

export async function restoreBackup(backup) {
  await replaceAll(backup.data);
  clearFilters();
  await loadAll();
}

// ── CSV Import ───────────────────────────────────────────────────────
export async function importCSV(rows, fileName, accountId) {
  const history = await getTransactions();
  const fresh = withoutDuplicates(
    rows.map((r) => ({ ...normalizeRow(r), accountId })),
    history.filter((tx) => tx.accountId === accountId)
  );
  const skipped = rows.length - fresh.length;
  if (fresh.length === 0) return { added: 0, skipped };

  const uploadId = await logUpload(fileName, fresh.length, accountId);
  const normalized = fresh.map((tx) => ({ ...tx, uploadId }));

  // Extract unique merchant names from descriptions
  const merchantNames = new Set();
  for (const tx of normalized) {
    const merchantName = extractMerchant(tx.description);
    if (merchantName) merchantNames.add(merchantName);
  }

  // Create merchants in database and map name → id
  const merchantMap = new Map();
  const existingMap = await knownMerchantNames();

  for (const name of merchantNames) {
    merchantMap.set(name, await findOrCreateMerchant(name, existingMap));
  }

  // Assign merchantId to each transaction
  for (const tx of normalized) {
    const merchantName = extractMerchant(tx.description);
    tx.merchantId = merchantName
      ? (merchantMap.get(merchantName) ??
        existingMap.get(merchantNameKey(merchantName)) ??
        null)
      : null;
  }

  await insertTransactions(normalized);
  await loadAll();
  return { added: normalized.length, skipped };
}

async function findOrCreateMerchant(name, knownMerchants) {
  const id = knownMerchants.get(merchantNameKey(name));
  return id ?? databaseAddMerchant(name);
}

// Balance is left out so a restated running balance can't hide a duplicate
function duplicateKey(tx) {
  return JSON.stringify([
    new Date(tx.date).toDateString(),
    tx.debit,
    tx.credit,
    tx.description.replaceAll(/\s+/g, ' '),
    tx.refNo,
    tx.checkNumber,
  ]);
}

// Matches by count: identical rows within one file are real repeat purchases,
// so only as many are skipped as are already stored
function withoutDuplicates(incoming, existing) {
  const stored = new Map();
  for (const tx of existing) {
    const key = duplicateKey(tx);
    stored.set(key, (stored.get(key) ?? 0) + 1);
  }
  return incoming.filter((tx) => {
    const key = duplicateKey(tx);
    const remaining = stored.get(key) ?? 0;
    if (remaining > 0) stored.set(key, remaining - 1);
    return remaining === 0;
  });
}

// Statement or current name → merchant id, used to match imports
async function knownMerchantNames() {
  const existingMerchants = await getMerchants();
  const existingMap = new Map();

  for (const m of existingMerchants) {
    existingMap.set(merchantNameKey(m.name), m.id);
  }
  const history = await getTransactions();
  for (const [name, id] of recoverNames(existingMerchants, history)) {
    existingMap.set(merchantNameKey(name), id);
  }
  // Set last so a remembered name wins over another merchant's current name
  for (const m of existingMerchants) {
    for (const name of rememberedNames(m)) {
      existingMap.set(merchantNameKey(name), m.id);
    }
  }

  return existingMap;
}

// Statement names a merchant answers to, besides its current name
function rememberedNames(merchant) {
  return [merchant.originalName, ...(merchant.aliases ?? [])].filter(Boolean);
}

// Renaming used to erase originalName. For those merchants, recover the names
// from their transactions, skipping any name split between merchants.
function recoverNames(merchantList, txs) {
  const damaged = new Set(
    merchantList.filter((m) => !m.originalName && !m.aliases).map((m) => m.id)
  );
  const owners = new Map(); // extracted name → Set of merchant ids
  for (const tx of txs) {
    const name = extractMerchant(tx.description);
    if (!name || !tx.merchantId) continue;
    if (!owners.has(name)) owners.set(name, new Set());
    owners.get(name).add(tx.merchantId);
  }
  return [...owners]
    .map(([name, ids]) => [name, ids.size === 1 ? [...ids][0] : null])
    .filter(([, id]) => damaged.has(id));
}

function normalizeRow(r) {
  // Webster CSV columns: Date, ReferenceNo., Type, Description, Debit, Credit, CheckNumber, Balance
  const rawDate = r['Date'] || '';
  const d = new Date(rawDate);
  const amount = Number.parseFloat(r['Debit'] || r['Credit'] || 0);
  // Other banks may omit the type or use their own words for it
  let type = (r['Type'] || '').toUpperCase();
  if (type !== 'DEBIT' && type !== 'CREDIT') {
    type = Number.parseFloat(r['Debit']) ? 'DEBIT' : 'CREDIT';
  }
  return {
    date: rawDate,
    year: Number.isNaN(d) ? null : d.getFullYear(),
    month: Number.isNaN(d) ? null : d.getMonth() + 1, // 1-indexed
    type,
    description: (r['Description'] || '').trim(),
    amount: Math.abs(amount),
    debit: Number.parseFloat(r['Debit'] || 0) || 0,
    credit: Number.parseFloat(r['Credit'] || 0) || 0,
    checkNumber: r['CheckNumber'] || null,
    balance: Number.parseFloat(r['Balance'] || 0) || 0,
    refNo: r['ReferenceNo.'] || null,
    merchantId: null, // Will be assigned during importCSV
  };
}

// ── Upload Management ────────────────────────────────────────────────
export async function removeUpload(uploadId) {
  await databaseDeleteUpload(uploadId);
  await loadAll();
}

/** Get all transactions for a given upload ID. */
export function getTransactionsForUpload(uploadId) {
  const allTxs = get(transactions);
  return allTxs.filter((tx) => tx.uploadId === uploadId);
}

// ── Categories ───────────────────────────────────────────────────────
export async function addCategory(name, color, parentId = null) {
  const id = await databaseAddCategory(name, color, parentId);
  await loadAll();
  return id;
}

export async function removeCategory(id) {
  await databaseDeleteCategory(id);
  await loadAll();
}

export async function updateCategory(id, name, color, parentId = null) {
  await databaseUpdateCategory(id, name, color, parentId);
  await loadAll();
}

// ── Tagging ──────────────────────────────────────────────────────────
export async function tagTx(txId, categoryId) {
  await databaseTag(txId, categoryId);
  await learnMerchantCategory(txId, categoryId);
  const all = await getAllTags();
  tags.set(all);
}

async function learnMerchantCategory(txId, categoryId) {
  const tx = get(transactions).find((item) => item.id === txId);
  if (!tx?.merchantId || categoryId == null) return;

  const merchant = get(merchants).find((item) => item.id === tx.merchantId);
  if (!merchant || merchant.categoryId != null) return;

  await databaseSetMerchantCategory(merchant.id, categoryId);
  merchants.update((items) =>
    items.map((item) =>
      item.id === merchant.id ? { ...item, categoryId } : item
    )
  );
}

async function backfillAutomaticCategories({
  transactions,
  categories,
  tags,
  merchants,
}) {
  const directByTx = new Map();
  for (const tag of tags) directByTx.set(tag.txId, tag.categoryId);

  const learnedCategories = learnMerchantCategories(transactions, directByTx);

  const updatedMerchants = merchants.map((merchant) => {
    if (merchant.categoryId != null) return merchant;

    const learned = learnedCategories.get(merchant.id);
    if (learned != null) return { ...merchant, categoryId: learned };

    const categoryId = inferCategoryId({
      description: '',
      merchantName: [
        merchant.name,
        merchant.originalName,
        ...(merchant.aliases ?? []),
      ]
        .filter(Boolean)
        .join(' '),
      categories,
    });
    return categoryId == null ? merchant : { ...merchant, categoryId };
  });

  const updatedTags = [...tags];
  const merchantById = new Map(
    updatedMerchants.map((merchant) => [merchant.id, merchant])
  );
  inferTransactionCategories({
    transactions,
    categories,
    merchantById,
    directByTx,
    updatedTags,
  });

  for (const merchant of updatedMerchants) {
    const existing = merchants.find((item) => item.id === merchant.id);
    if (merchant.categoryId !== existing?.categoryId) {
      await databaseSetMerchantCategory(merchant.id, merchant.categoryId);
    }
  }

  const existingTagKeys = new Set(tags.map((tag) => tag.txId));
  for (const tag of updatedTags) {
    if (!existingTagKeys.has(tag.txId)) {
      await databaseTag(tag.txId, tag.categoryId);
    }
  }

  return {
    transactions,
    tags: updatedTags,
    merchants: updatedMerchants,
  };
}

function learnMerchantCategories(transactions, directByTx) {
  const countsByMerchant = new Map();
  for (const tx of transactions) {
    if (!tx.merchantId || !directByTx.has(tx.id)) continue;
    const counts = countsByMerchant.get(tx.merchantId) ?? new Map();
    const categoryId = directByTx.get(tx.id);
    counts.set(categoryId, (counts.get(categoryId) ?? 0) + 1);
    countsByMerchant.set(tx.merchantId, counts);
  }

  const learned = new Map();
  for (const [merchantId, counts] of countsByMerchant) {
    const ordered = [...counts].toSorted((a, b) => b[1] - a[1]);
    if (ordered.length === 1 || ordered[0][1] > ordered[1][1]) {
      learned.set(merchantId, ordered[0][0]);
    }
  }
  return learned;
}

function inferTransactionCategories({
  transactions,
  categories,
  merchantById,
  directByTx,
  updatedTags,
}) {
  for (const tx of transactions) {
    if (directByTx.has(tx.id)) continue;
    const merchant = merchantById.get(tx.merchantId);
    if (merchant?.categoryId != null) continue;

    const categoryId = inferCategoryId({
      description: tx.description,
      merchantName: merchant?.name ?? '',
      categories,
    });
    if (categoryId == null) continue;

    updatedTags.push({ txId: tx.id, categoryId });
    directByTx.set(tx.id, categoryId);
  }
}

export async function untagTx(txId) {
  await databaseUntag(txId);
  const all = await getAllTags();
  tags.set(all);
}

export async function bulkTagTx(categoryId) {
  await Promise.all(get(filteredTxs).map((tx) => tagTx(tx.id, categoryId)));
}

// Helper to check if transaction has category
function hasCategoryId(txId, categoryId, tags, allCategories) {
  const catIds = new Set(getTxTags(txId, tags));
  const selected = allCategories.find((category) => category.id === categoryId);
  if (selected?.parentId == null) {
    const subcategoryIds = new Set(
      allCategories
        .filter((category) => category.parentId === categoryId)
        .map((category) => category.id)
    );
    return [...catIds].some((id) => subcategoryIds.has(id));
  }
  return catIds.has(categoryId);
}

// Helper to check if transaction is uncategorized
function isUncategorized(txId, tags) {
  return new Set(getTxTags(txId, tags)).size === 0;
}

function getTxTags(txId, tags) {
  return tags.filter((t) => t.txId === txId).map((t) => t.categoryId);
}

// Helper to get original merchant name from transaction (for CSV import lookups)
/** @param {import('../lib/database.js').TransactionWithOriginalName} tx */
export function getOriginalMerchantName(txId) {
  const allTxs = get(transactions);
  return allTxs.find((tx) => tx.id === txId)?.original_name;
}

// ── Merchants ────────────────────────────────────────────────────────
export async function addMerchant(name, color, categoryId) {
  const id = await databaseAddMerchant(name, color, categoryId);
  await loadAll();
  return id;
}

export async function removeMerchant(id) {
  await databaseDeleteMerchant(id);
  await loadAll();
}

export async function removeMerchants(ids) {
  for (const id of ids) await databaseDeleteMerchant(id);
  await loadAll();
}

export async function restoreMerchants(records) {
  for (const record of records) {
    await databaseRestoreMerchant(record.merchant, record.recurring);
  }
  await loadAll();
}

export async function updateMerchant(id, name, color, categoryId) {
  await databaseUpdateMerchant(id, name, color, categoryId);
  await loadAll();
}

export async function reassignMerchant(txId, merchantId) {
  await updateTransactionMerchant(txId, merchantId);
  const txs = await getTransactions();
  transactions.set(classify(txs, get(accounts)));
}

// Every name the selected merchants answer to → matching transaction count
function countNames(targetId, selected, txs) {
  const ids = new Set(selected.map((m) => m.id));
  const counts = new Map();
  for (const m of selected) {
    const names = rememberedNames(m);
    if (m.id !== targetId) names.push(m.name);
    for (const name of names) counts.set(name, 0);
  }
  for (const tx of txs) {
    if (!ids.has(tx.merchantId)) continue;
    const name = extractMerchant(tx.description);
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return counts;
}

// Names that a merge would newly route to the target, for review beforehand.
// count is how many of the selected transactions carry that name.
export function mergeNameCandidates(targetId, ids, merchantList, txs) {
  const selected = merchantList.filter((m) => ids.includes(m.id));
  const target = selected.find((m) => m.id === targetId);
  if (!target) return [];

  const counts = countNames(targetId, selected, txs);

  // Drop names the target already has, or that belong to an unselected merchant
  const taken = new Set([target.name, ...rememberedNames(target)]);
  for (const m of merchantList) {
    if (ids.includes(m.id)) continue;
    for (const name of [m.name, ...rememberedNames(m)]) taken.add(name);
  }
  return [...counts]
    .filter(([name]) => !taken.has(name))
    .map(([name, count]) => ({ name, count }))
    .toSorted((a, b) => a.name.localeCompare(b.name));
}

export async function mergeMerchants(targetId, sourceIds, names) {
  const target = get(merchants).find((m) => m.id === targetId);
  const sources = sourceIds.filter((id) => id !== targetId);
  const aliases = [...new Set([...(target?.aliases ?? []), ...names])];
  await databaseMergeMerchants(targetId, sources, aliases);
  if (sources.includes(get(filterMerchant)?.id)) filterMerchant.set(null);
  await loadAll();
}

// Helper to calculate spending for a merchant
export function spendForMerchant(merchantId, txs) {
  return txs
    .filter((tx) => tx.merchantId === merchantId && tx.type === 'DEBIT')
    .reduce((sum, tx) => sum + tx.amount, 0);
}

export async function bulkMerchantTx(merchantId) {
  await Promise.all(
    get(filteredTxs).map((tx) => reassignMerchant(tx.id, merchantId))
  );
}

// ── Dev helper ───────────────────────────────────────────────────────
export async function resetAll() {
  await clearAll();
  await loadAll();
}
