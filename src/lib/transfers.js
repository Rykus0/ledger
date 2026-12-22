// The one definition of a transfer. Classification happens when transactions are
// loaded; IndexedDB keeps the bank's original type, so changing this rule
// reclassifies existing data with no migration.

export function isTransfer(tx) {
  const description = (tx.description ?? '').toUpperCase();
  return description.startsWith('WEB TXFR') || description.includes('TRANSFER');
}

export function classify(txs) {
  return txs.map((tx) => (isTransfer(tx) ? { ...tx, type: 'TRANSFER' } : tx));
}

/** Which way the money moved, including for transfers. */
export function direction(tx) {
  if (tx.type !== 'TRANSFER') return tx.type;
  return tx.credit ? 'CREDIT' : 'DEBIT';
}

/**
 * Transactions that count toward charts and totals. Transfers are dropped, or
 * when included, counted as money in or out.
 */
export function countable(txs, includeTransfers) {
  if (!includeTransfers) return txs.filter((tx) => tx.type !== 'TRANSFER');
  return txs.map((tx) =>
    tx.type === 'TRANSFER' ? { ...tx, type: direction(tx) } : tx
  );
}
