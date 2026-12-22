import { dueDates, latestCharges } from './recurring.js';

const GRACE_DAYS = 5;

const signed = (tx) => (tx.credit ? Math.abs(tx.amount) : -Math.abs(tx.amount));
const cents = (n) => Math.round(n * 100);
const time = (tx) => new Date(tx.date).getTime();

/**
 * The balance after the most recent transaction, or null without data.
 *
 * Several rows can share the last date in either order. The final one is the
 * row whose balance no other row on that day started from.
 */
export function latestBalance(txs) {
  if (txs.length === 0) return null;
  const last = Math.max(...txs.map((tx) => time(tx)));
  const day = txs.filter((tx) => time(tx) === last);
  const startedFrom = new Set(day.map((tx) => cents(tx.balance - signed(tx))));
  const final = day.find((tx) => !startedFrom.has(cents(tx.balance))) ?? day[0];
  return { amount: final.balance, date: new Date(last) };
}

/** Latest balance and statement date for each account. */
export function latestBalances(txs) {
  const groups = Map.groupBy(txs, (tx) => tx.accountId);
  return new Map([...groups].map(([id, list]) => [id, latestBalance(list)]));
}

/**
 * Confirmed merchant bills that did not arrive or cost more than saved.
 * "Missed" is judged against the account's newest imported date, not today, so data that
 * simply hasn't been imported yet raises nothing.
 */
export function findAlerts(items, txs) {
  const latest = latestCharges(txs);
  const statements = latestBalances(txs);

  const alerts = [];
  for (const item of items) {
    if (item.status !== 'confirmed' || !item.merchantId) continue;
    if (item.kind === 'income') continue;
    const last = latest.bill.get(item.merchantId);
    const statement = statements.get(latest.account.get(item.merchantId));
    if (!statement) continue;
    const cutoff = new Date(statement.date);
    cutoff.setDate(cutoff.getDate() - GRACE_DAYS);

    const [missed] = dueDates(item, last, new Date(0), cutoff);
    if (missed) alerts.push({ type: 'missed', item, date: missed });

    const charge = txs.find(
      (tx) =>
        tx.merchantId === item.merchantId && tx.date === last && !tx.credit
    );
    const amount = charge ? Math.abs(charge.amount) : 0;
    if (cents(amount) > cents(item.amount)) {
      alerts.push({ type: 'increase', item, amount, date: new Date(last) });
    }
  }
  return alerts;
}
