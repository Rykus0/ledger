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
  deleteMerchant as databaseDeleteMerchant,
  updateTransactionMerchant,
  clearAll,
} from '../lib/database.js';
import { extractMerchant } from '../lib/parse.js';

export const transactions = writable([]); // Initialize with empty array to ensure iterability
export const categories = writable([]);
export const merchants = writable([]);
export const tags = writable([]); // [{ id, txId, categoryId }]
export const uploads = writable([]);

// Filter selection - now arrays for multi-select (empty array means "All")
export const filterYear = writable([]); // [2025] or [] for All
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
export const filteredTxs = derived(
  [
    transactions,
    filterYear,
    filterMonth,
    filterCategory,
    filterMerchant,
    tags,
    searchQuery,
  ],
  ([$txs, $year, $month, $category, $merchant, $tags, $q]) => {
    const q = $q.toLowerCase();
    return $txs.filter((tx) => {
      // Year filter - AND logic: if array is not empty, tx.year must match ALL selected years
      if ($year.length > 0 && !$year.includes(tx.year)) return false;

      // Month filter - AND logic: if array is not empty, tx.month must match ALL selected months
      if ($month.length > 0 && !$month.includes(tx.month)) return false;

      // Category filter
      if ($category === 'uncategorized') {
        return isUncategorized(tx.id, $tags);
      } else if ($category) {
        return hasCategoryId(tx.id, $category.id, $tags);
      }

      // Merchant filter
      if ($merchant && tx.merchantId !== $merchant.id) return false;

      // Search filter
      if (q && !tx.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }
);

export const totalMonths = derived([filteredTxs], ([$txs]) => {
  const months = new Set();

  for (const tx of $txs) {
    const d = new Date(tx.date);
    months.add(`${d.getMonth() + 1}/${d.getFullYear()}`);
  }

  return months.size;
});

// Derived: transactions after filters AND sorting
export const sortedTxs = derived(
  [filteredTxs, sortColumn, sortDirection],
  () => {
    // Get current values from stores - use get() to avoid reactive reference issues in self-references
    const $tss = get(filteredTxs);
    const $column = get(sortColumn);
    const $direction = get(sortDirection);

    // Ensure we always return an array for iterability - handle undefined inputs gracefully

    let txs = [];

    if ($tss === null || $tss === undefined) {
      return txs;
    } else {
      const array = Array.isArray($tss) ? $tss : [$tss];

      try {
        txs = [...array].toSorted(
          $direction === 'desc'
            ? sortDescending($column)
            : sortAscending($column)
        );
      } catch {
        // Fallback if toSorted fails - return empty array
        txs = [];
      }
    }

    return txs;
  }
);

// Sort ascending helper (used by derived store)
function sortAscending(column) {
  switch (column) {
    case 'date':
      return (a, b) => new Date(a.date) - new Date(b.date);
    case 'description':
      return (a, b) => a.description.localeCompare(b.description);
    case 'amount':
      return (a, b) => a.amount - b.amount;
    case 'category':
      return (a, b) => a.category.localeCompare(b.category);
    case 'merchant':
      return (a, b) => a.merchant.localeCompare(b.merchant);
    case 'tags':
      return (a, b) =>
        (a.tags || []).join(',').localeCompare((b.tags || []).join(','));
  }
}

// Sort descending helper (used by derived store)
function sortDescending(column) {
  switch (column) {
    case 'date':
      return (a, b) => new Date(b.date) - new Date(a.date);
    case 'description':
      return (a, b) => b.description.localeCompare(a.description);
    case 'amount':
      return (a, b) => b.amount - a.amount;
    case 'category':
      return (a, b) => b.category.localeCompare(a.category);
    case 'merchant':
      return (a, b) => b.merchant.localeCompare(a.merchant);
    case 'tags':
      return (a, b) =>
        (b.tags || []).join(',').localeCompare((a.tags || []).join(','));
  }
}

// Derived: summary stats for filtered set
export const summary = derived(filteredTxs, ($txs) => {
  let debits = 0,
    credits = 0;
  for (const tx of $txs.filter((t) => {
    return (
      !t.description.startsWith('WEB TXFR') &&
      !t.description.includes('TRANSFER')
    );
  })) {
    if (tx.type === 'DEBIT') debits += Math.abs(tx.amount);
    if (tx.type === 'CREDIT') credits += Math.abs(tx.amount);
  }
  return { debits, credits, net: credits - debits, count: $txs.length };
});

// ── Load everything from IndexedDB ──────────────────────────────────
export async function loadAll() {
  const [txs, cats, tgs, ups, mercs] = await Promise.all([
    getTransactions(),
    getCategories(),
    getAllTags(),
    getUploads(),
    getMerchants(),
  ]);
  transactions.set(txs);
  categories.set(cats);
  tags.set(tgs);
  uploads.set(ups);
  merchants.set(mercs);
}

// ── CSV Import ───────────────────────────────────────────────────────
export async function importCSV(rows, fileName) {
  const uploadId = await logUpload(fileName, rows.length);
  const normalized = rows.map((r) => normalizeRow(r, uploadId));

  // Extract unique merchant names from descriptions
  const merchantNames = new Set();
  for (const tx of normalized) {
    const merchantName = extractMerchant(tx.description);
    if (merchantName) merchantNames.add(merchantName);
  }

  // Create merchants in database and map name → id
  const merchantMap = new Map();
  const existingMerchants = await getMerchants();
  const existingMap = new Map();

  for (const m of existingMerchants) {
    existingMap.set(m.original_name, m.id);
    existingMap.set(m.name, m.id);
  }

  for (const name of merchantNames) {
    if (existingMap.has(name)) {
      merchantMap.set(name, existingMap.get(name));
    } else {
      const id = await databaseAddMerchant(name);
      merchantMap.set(name, id);
    }
  }

  // Assign merchantId to each transaction
  for (const tx of normalized) {
    const merchantName = extractMerchant(tx.description);
    tx.merchantId =
      merchantName && merchantMap.has(merchantName)
        ? merchantMap.get(merchantName)
        : null;
  }

  await insertTransactions(normalized);
  await loadAll();
  return normalized.length;
}

function normalizeRow(r, uploadId) {
  // Webster CSV columns: Date, ReferenceNo., Type, Description, Debit, Credit, CheckNumber, Balance
  const rawDate = r['Date'] || '';
  const d = new Date(rawDate);
  const amount = Number.parseFloat(r['Debit'] || r['Credit'] || 0);
  return {
    uploadId,
    date: rawDate,
    year: Number.isNaN(d) ? null : d.getFullYear(),
    month: Number.isNaN(d) ? null : d.getMonth() + 1, // 1-indexed
    type: (r['Type'] || '').toUpperCase(),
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
export async function addCategory(name, color) {
  await databaseAddCategory(name, color);
  await loadAll();
}

export async function removeCategory(id) {
  await databaseDeleteCategory(id);
  await loadAll();
}

export async function updateCategory(id, name, color) {
  await databaseUpdateCategory(id, name, color);
  await loadAll();
}

// ── Tagging ──────────────────────────────────────────────────────────
export async function tagTx(txId, categoryId) {
  await databaseTag(txId, categoryId);
  const all = await getAllTags();
  tags.set(all);
}

export async function untagTx(txId, categoryId) {
  await databaseUntag(txId, categoryId);
  const all = await getAllTags();
  tags.set(all);
}

export async function bulkTagTx(categoryId) {
  await Promise.all(get(filteredTxs).map((tx) => tagTx(tx.id, categoryId)));
}

// Helper to check if transaction has category
function hasCategoryId(txId, categoryId, tags) {
  const catIds = new Set(getTxTags(txId, tags));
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
export async function addMerchant(name, color) {
  await databaseAddMerchant(name, color);
  await loadAll();
}

export async function removeMerchant(id) {
  await databaseDeleteMerchant(id);
  await loadAll();
}

export async function updateMerchant(id, name, color) {
  await databaseUpdateMerchant(id, name, color);
  await loadAll();
}

export async function reassignMerchant(txId, merchantId) {
  await updateTransactionMerchant(txId, merchantId);
  const txs = await getTransactions();
  transactions.set(txs);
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
