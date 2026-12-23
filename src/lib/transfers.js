// The one definition of a transfer. Classification happens when transactions are
// loaded; IndexedDB keeps the bank's original type, so changing this rule
// reclassifies existing data with no migration.

export function isTransfer(tx) {
  // Banks abbreviate "transfer" as XFER or TXFR, e.g. "WEB XFER TO SAV"
  const description = tx.description ?? '';
  // SoFi names only the other account: "To Account • 2171"
  return (
    /TRANSFER|\bT?XFER\b|\bTXFR\b/i.test(description) ||
    /^\s*(to|from) account\W*\d{4}\b/i.test(description)
  );
}

const MATCH_DAYS = 5;
const cents = (tx) => Math.round(Math.abs(tx.amount) * 100);
const daysApart = (a, b) =>
  Math.abs(new Date(a.date) - new Date(b.date)) / 86_400_000;

/**
 * Indexes of transfers. Besides the description rule, a payment received on a
 * credit card is a transfer, and so is the checking debit that paid it (same
 * amount within a few days), so card spending isn't counted twice.
 */
function findTransfers(txs, accounts) {
  const kinds = new Map(accounts.map((a) => [a.id, a.kind]));
  const found = new Set(txs.filter((tx) => isTransfer(tx)));
  const payments = txs.filter(
    (tx) =>
      kinds.get(tx.accountId) === 'credit' &&
      tx.credit &&
      /payment|autopay/i.test(tx.description)
  );
  const debits = txs.filter(
    (tx) => kinds.get(tx.accountId) === 'checking' && !tx.credit
  );
  const used = new Set();
  for (const payment of payments) {
    found.add(payment);
    // Prefer a debit already known to be a transfer, then the closest date
    const [match] = debits
      .filter(
        (tx) =>
          !used.has(tx) &&
          cents(tx) === cents(payment) &&
          daysApart(tx, payment) <= MATCH_DAYS
      )
      .toSorted(
        (a, b) =>
          found.has(b) - found.has(a) ||
          daysApart(a, payment) - daysApart(b, payment)
      );
    if (match) {
      used.add(match);
      found.add(match);
    }
  }
  return found;
}

export function classify(txs, accounts = []) {
  const transfers = findTransfers(txs, accounts);
  // `transferOverride` is the user's own choice and beats the rules
  return txs.map((tx) =>
    (tx.transferOverride ?? transfers.has(tx))
      ? { ...tx, type: 'TRANSFER' }
      : tx
  );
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
