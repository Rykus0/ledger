// Maps the columns of any bank's CSV onto the column names importCSV reads.

export const SKIP = '';

export const FIELDS = [
  {
    key: 'Date',
    label: 'Date',
    aliases: ['transactiondate', 'postingdate', 'posteddate'],
  },
  { key: 'Description', label: 'Description', aliases: [] },
  {
    key: 'Debit',
    label: 'Debit (money out)',
    aliases: ['debit', 'withdrawal'],
  },
  { key: 'Credit', label: 'Credit (money in)', aliases: ['credit', 'deposit'] },
  {
    key: 'Amount',
    label: 'Amount (negative = money out)',
    aliases: ['amount'],
  },
  { key: 'Type', label: 'Type', aliases: ['transactiontype'] },
  {
    key: 'ReferenceNo.',
    label: 'Reference number',
    aliases: ['referenceno', 'referencenumber', 'reference'],
  },
  {
    key: 'CheckNumber',
    label: 'Check number',
    aliases: ['checknumber', 'checkno'],
  },
  { key: 'Balance', label: 'Balance', aliases: ['runningbalance'] },
];

const simplify = (text) => text.toLowerCase().replaceAll(/[^a-z0-9]/g, '');

/** Preselect a field for each header that matches its name or an alias. */
export function guessMapping(headers, saved = {}) {
  // A layout already saved for the account wins over guessing
  if (headers.every((header) => header in saved)) {
    return Object.fromEntries(headers.map((header) => [header, saved[header]]));
  }
  const used = new Set();
  return Object.fromEntries(
    headers.map((header) => {
      const name = simplify(header);
      const field = FIELDS.find(
        (f) =>
          !used.has(f.key) &&
          (simplify(f.key) === name || f.aliases.includes(name))
      );
      if (field) used.add(field.key);
      return [header, field?.key ?? SKIP];
    })
  );
}

/** What still has to be mapped before the file can be imported. */
export function missingFields(mapping) {
  const chosen = new Set(Object.values(mapping));
  const missing = ['Date', 'Description'].filter((key) => !chosen.has(key));
  if (!['Debit', 'Credit', 'Amount'].some((key) => chosen.has(key))) {
    missing.push('Debit, Credit or Amount');
  }
  return missing;
}

// "$1,234.50" and "(12.00)" to plain numbers. Blank and zero become ''.
function cleanNumber(value = '') {
  const text = value.replaceAll(/[$,\s]/g, '').replace(/^\((.*)\)$/, '-$1');
  return Number.parseFloat(text) ? text : '';
}

// new Date() reads 2026-01-01 as UTC, which lands on the previous day locally
function cleanDate(value = '') {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(value.trim());
  if (!iso) return value.trim();
  return `${Number(iso[2])}/${Number(iso[3])}/${iso[1]}`;
}

function mapRow(row, mapping, invert) {
  const result = {};
  for (const [header, key] of Object.entries(mapping)) {
    if (key !== SKIP) result[key] = row[header] ?? '';
  }
  result.Date = cleanDate(result.Date);
  for (const key of ['Debit', 'Credit', 'Amount', 'Balance']) {
    result[key] = cleanNumber(result[key]);
  }
  if (invert && result.Amount) {
    result.Amount = result.Amount.startsWith('-')
      ? result.Amount.slice(1)
      : `-${result.Amount}`;
  }
  // Separate debit/credit columns win over a signed amount
  if (!result.Debit && !result.Credit && result.Amount) {
    result[result.Amount.startsWith('-') ? 'Debit' : 'Credit'] = result.Amount;
  }
  return result;
}

/** Rows re-keyed to ledger columns. Rows without a readable date are dropped. */
export function applyMapping(rows, mapping, invert = false) {
  return rows
    .map((row) => mapRow(row, mapping, invert))
    .filter((row) => !Number.isNaN(new Date(row.Date).getTime()));
}
