const DAYS_PER_MONTH = 365.25 / 12;
const monthNumber = (date) => date.getFullYear() * 12 + date.getMonth();

/**
 * What a recurring charge costs per month, based on how often it is billed.
 *
 * N billing dates have N - 1 gaps between them, so the total covers the span
 * from first to last plus one more average gap. Months hidden by the year or
 * month filters are skipped, so filtering doesn't make billing look less often.
 * The period is never shorter than a month, so charges a few days apart can't
 * extrapolate to more than was actually spent.
 */
export function monthlyCost(txs, years = [], months = []) {
  const dates = txs.map((tx) => new Date(tx.date)).toSorted((a, b) => a - b);
  const firstMonth = monthNumber(dates[0]);

  const position = (date) => {
    let shown = 0;
    for (let n = firstMonth; n < monthNumber(date); n++) {
      const hidden =
        (years.length > 0 && !years.includes(Math.floor(n / 12))) ||
        (months.length > 0 && !months.includes((n % 12) + 1));
      if (!hidden) shown++;
    }
    return shown * DAYS_PER_MONTH + date.getDate();
  };

  const billingDates = new Set(dates.map((date) => date.getTime())).size;
  const span = position(dates.at(-1)) - position(dates[0]);
  const period =
    billingDates > 1 ? (span * billingDates) / (billingDates - 1) : 0;
  const total = txs.reduce((sum, tx) => sum + tx.amount, 0);
  return (total * DAYS_PER_MONTH) / Math.max(period, DAYS_PER_MONTH);
}
