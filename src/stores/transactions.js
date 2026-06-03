/**
 * transactions.js — reactive store wrapping IndexedDB reads
 */
import { writable, derived } from 'svelte/store';
import { getTransactions, getAllTags, getCategories } from '../lib/database.js';

export const allTransactions = writable([]);
export const allTags = writable([]);
export const allCategories = writable([]);

// Active filters
export const filterYear = writable(null);
export const filterMonth = writable(null);
export const filterType = writable(''); // '' | 'DEBIT' | 'CREDIT'
export const searchQuery = writable('');

/** Reload everything from IndexedDB */
export async function refresh() {
  const [txs, tags, cats] = await Promise.all([
    getTransactions(),
    getAllTags(),
    getCategories(),
  ]);
  allTransactions.set(txs);
  allTags.set(tags);
  allCategories.set(cats);
}

/** Derived: filtered transaction list */
export const filteredTransactions = derived(
  [allTransactions, filterYear, filterMonth, filterType, searchQuery],
  ([$txs, $year, $month, $type, $q]) => {
    const q = $q.toLowerCase().trim();
    return $txs.filter((tx) => {
      if ($year && tx.year !== $year) return false;
      if ($month && tx.month !== $month) return false;
      if ($type && tx.type !== $type) return false;
      if (q && !tx.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }
);

/** Derived: tag lookup map  txId → categoryId[] */
export const tagMap = derived(allTags, ($tags) => {
  const m = new Map();
  for (const t of $tags) {
    if (!m.has(t.txId)) m.set(t.txId, []);
    m.get(t.txId).push(t.categoryId);
  }
  return m;
});

/** Derived: category lookup map  id → category object */
export const categoryMap = derived(allCategories, ($cats) => {
  return new Map($cats.map((c) => [c.id, c]));
});
