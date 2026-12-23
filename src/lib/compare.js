// A period is { year, from, to } with months numbered 1 to 12.

export const monthsIn = ({ from, to }) =>
  Array.from(
    { length: Math.max(to - from + 1, 0) },
    (_, index) => from + index
  );

export const inPeriod = (tx, { year, from, to }) =>
  tx.year === year && tx.month >= from && tx.month <= to;

/** The two latest years, over the months the newest year has reached. */
export function defaultPeriods(txs) {
  const years = [...new Set(txs.map((tx) => tx.year).filter(Boolean))].toSorted(
    (a, b) => b - a
  );
  const [latest, previous = latest] = years;
  const to = Math.max(
    1,
    ...txs.filter((tx) => tx.year === latest).map((tx) => tx.month)
  );
  return [
    { year: previous, from: 1, to },
    { year: latest, from: 1, to },
  ];
}

/** Total absolute amount of one type per key, for the rows in a period. */
export function totalsBy(txs, period, type, keyOf) {
  const totals = new Map();
  for (const tx of txs) {
    if (tx.type !== type || !inPeriod(tx, period)) continue;
    const key = keyOf(tx);
    totals.set(key, (totals.get(key) ?? 0) + Math.abs(tx.amount));
  }
  return totals;
}
