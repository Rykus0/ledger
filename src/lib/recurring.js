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

export const FREQUENCIES = [
  { key: 'weekly', label: 'Weekly', perMonth: 52 / 12 },
  { key: 'biweekly', label: 'Every 2 weeks', perMonth: 26 / 12 },
  { key: 'monthly', label: 'Monthly', perMonth: 1 },
  { key: 'bimonthly', label: 'Every 2 months', perMonth: 1 / 2 },
  { key: 'quarterly', label: 'Quarterly', perMonth: 1 / 3 },
  { key: 'semiannual', label: 'Every 6 months', perMonth: 1 / 6 },
  { key: 'yearly', label: 'Yearly', perMonth: 1 / 12 },
];

/** The listed frequency closest to an observed number of charges per month. */
export function guessFrequency(perMonth) {
  const distance = (f) => Math.abs(Math.log(f.perMonth / perMonth));
  return FREQUENCIES.toSorted((a, b) => distance(a) - distance(b))[0].key;
}

export function monthlyAmount({ amount, frequency }) {
  return amount * FREQUENCIES.find((f) => f.key === frequency).perMonth;
}

const STEP_DAYS = { weekly: 7, biweekly: 14 };
const STEP_MONTHS = {
  monthly: 1,
  bimonthly: 2,
  quarterly: 3,
  semiannual: 6,
  yearly: 12,
};

/** The date `count` intervals after `anchor`. Month ends are clamped. */
function addSteps(anchor, frequency, count) {
  const year = anchor.getFullYear();
  const day = anchor.getDate();
  if (STEP_DAYS[frequency]) {
    return new Date(
      year,
      anchor.getMonth(),
      day + STEP_DAYS[frequency] * count
    );
  }
  const month = anchor.getMonth() + STEP_MONTHS[frequency] * count;
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, lastDay));
}

const localDate = (iso) => new Date(`${iso}T00:00:00`);

/**
 * Expected dates for a saved item between `from` and `to`, inclusive.
 *
 * A date the user entered is used until a charge arrives within half an
 * interval of it (or later); after that the latest charge takes over.
 */
export function dueDates(item, lastCharge, from, to) {
  const due = item.dueDate ? localDate(item.dueDate) : null;
  const last = lastCharge ? new Date(lastCharge) : null;
  const halfInterval =
    ((STEP_DAYS[item.frequency] ?? STEP_MONTHS[item.frequency] * 30) / 2) *
    86_400_000;
  const useDue = due && (!last || last < due - halfInterval);
  const anchor = useDue ? due : last;
  if (!anchor) return [];

  const dates = [];
  for (let count = useDue ? 0 : 1; ; count++) {
    const date = addSteps(anchor, item.frequency, count);
    if (date > to) return dates;
    if (date >= from) dates.push(date);
  }
}

/** Latest date per merchant, for money out and money in separately. */
export function latestCharges(txs) {
  // `account` is where each merchant's latest money-out charge happened
  const latest = { bill: new Map(), income: new Map(), account: new Map() };
  for (const tx of txs) {
    const credit =
      tx.type === 'CREDIT' || (tx.type === 'TRANSFER' && tx.credit);
    const dates = latest[credit ? 'income' : 'bill'];
    const known = dates.get(tx.merchantId);
    if (!known || new Date(tx.date) > new Date(known)) {
      dates.set(tx.merchantId, tx.date);
      if (!credit) latest.account.set(tx.merchantId, tx.accountId);
    }
  }
  return latest;
}
