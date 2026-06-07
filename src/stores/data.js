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
  clearAll,
} from '../lib/database.js';

export const transactions = writable([]);
export const categories = writable([]);
export const tags = writable([]); // [{ id, txId, categoryId }]
export const uploads = writable([]);

export const filterYear = writable(null);
export const filterMonth = writable(null);
export const searchQuery = writable('');

// Category filter store
export const filterCategory = writable(null);

// Derived: transactions after filters
export const filteredTxs = derived(
  [transactions, filterYear, filterMonth, filterCategory, tags, searchQuery],
  ([$txs, $year, $month, $category, $tags, $q]) => {
    const q = $q.toLowerCase();
    return $txs.filter((tx) => {
      if ($year && tx.year !== $year) return false;
      if ($month && tx.month !== $month) return false;
      if ($category === 'uncategorized') {
        return isUncategorized(tx.id, $tags);
      } else if ($category) {
        return hasCategoryId(tx.id, $category.id, $tags);
      }
      if (q && !tx.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }
);

// Derived: summary stats for filtered set
export const summary = derived(filteredTxs, ($txs) => {
  let debits = 0,
    credits = 0;
  for (const tx of $txs) {
    if (tx.type === 'DEBIT') debits += Math.abs(tx.amount);
    if (tx.type === 'CREDIT') credits += Math.abs(tx.amount);
  }
  return { debits, credits, net: credits - debits, count: $txs.length };
});

// ── Load everything from IndexedDB ──────────────────────────────────
export async function loadAll() {
  const [txs, cats, tgs, ups] = await Promise.all([
    getTransactions(),
    getCategories(),
    getAllTags(),
    getUploads(),
  ]);
  transactions.set(txs);
  categories.set(cats);
  tags.set(tgs);
  uploads.set(ups);
}

// ── CSV Import ───────────────────────────────────────────────────────
export async function importCSV(rows, fileName) {
  const uploadId = await logUpload(fileName, rows.length);
  const normalized = rows.map((r) => normalizeRow(r, uploadId));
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

// ── Dev helper ───────────────────────────────────────────────────────
export async function resetAll() {
  await clearAll();
  await loadAll();
}
