/** Format a number as USD currency. */
export function usd(n) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(n);
}

/** Short month name from 1-indexed month number. */
export const MONTHS = [
  '',
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function monthName(m) {
  return MONTHS[m] ?? '';
}

/** Get date range (first and last date) from an array of transactions. */
export function getUploadDateRange(transactions) {
  if (!transactions || transactions.length === 0) {
    return '';
  }

  // Sort by date to find min and max
  // Dates are formatted as "M/D/YYYY" or "MM/DD/YYYY"
  const sorted = [...transactions].toSorted((a, b) => {
    const dateA = new Date(a.date);
    const dateB = new Date(b.date);
    return dateA - dateB;
  });

  const firstDate = sorted[0].date;
  const lastDate = sorted.at(-1).date;

  if (firstDate === lastDate) {
    return firstDate;
  }

  return `${firstDate} – ${lastDate}`;
}

export function generateRandomColor() {
  return (
    '#' +
    // eslint-disable-next-line sonarjs/pseudo-random
    Math.floor(Math.random() * 16_777_215)
      .toString(16)
      .padStart(6, '0')
  );
}
