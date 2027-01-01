/**
 * parse.js — CSV → transaction objects
 *
 * Expected columns (Webster Bank export):
 *   Date, Type, Description, Debit, Credit, Check Number, Balance
 */
import Papa from 'papaparse';

/**
 * Parse a CSV File object into an array of transaction rows ready for IndexedDB.
 * @param {File} file
 * @param {number} uploadId — foreign key from the uploads store
 * @returns {Promise<{rows: object[], errors: string[]}>}
 */
export function parseCSV(file, uploadId) {
  return new Promise((resolve) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
      complete({ data, errors }) {
        const parseErrors = errors.map(
          (error) => `Row ${error.row}: ${error.message}`
        );
        const rows = [];
        for (const raw of data) {
          const row = normalizeRow(raw, uploadId);
          if (row) rows.push(row);
        }
        resolve({ rows, errors: parseErrors });
      },
      error(error) {
        resolve({ rows: [], errors: [error.message] });
      },
    });
  });
}

function parseAmount(string_) {
  if (!string_ || string_.trim() === '') return null;
  return Number.parseFloat(string_.replaceAll(/[$,]/g, '')) || null;
}

function normalizeRow(raw, uploadId) {
  // Flexible header matching
  const get = (candidates) => {
    for (const k of candidates) {
      const found = Object.keys(raw).find(
        (h) => h.toLowerCase().replaceAll(/\s+/g, '') === k
      );
      if (found) return raw[found]?.trim() ?? '';
    }
    return '';
  };

  const dateString = get(['date']);
  if (!dateString) return null;

  const date = new Date(dateString);
  if (Number.isNaN(date)) return null;

  const debit = parseAmount(get(['debit']));
  const credit = parseAmount(get(['credit']));
  const amount = credit ?? (debit != null ? -debit : 0);

  return {
    uploadId,
    date: date.toISOString().slice(0, 10), // YYYY-MM-DD
    year: date.getFullYear(),
    month: date.getMonth() + 1, // 1–12
    type: get(['type']).toUpperCase() || (credit ? 'CREDIT' : 'DEBIT'),
    description: get(['description']),
    debit,
    credit,
    amount, // positive = inflow, negative = outflow
    balance: parseAmount(get(['balance'])),
    checkNumber: get(['checknumber', 'check#', 'checkno']) || null,
  };
}

/**
 * Extract a merchant name from a transaction description.
 * Returns a normalized merchant name or null if the description
 * doesn't represent a merchant transaction (e.g., transfers).
 *
 * Examples:
 *   "WHOLE FOODS #123 - MARKET" → "Whole Foods"
 *   "AMAZON.COM AMZN.COM/BILL" → "Amazon.com"
 *   "STARBUCKS #45678" → "Starbucks"
 *   "TRANSFER TO SAVINGS" → null
 *   "ATM WITHDRAWAL" → null
 */
export function extractMerchant(description) {
  if (!description || typeof description !== 'string') return null;

  const desc = description.trim();

  // Filter out transfers, internal movements, and non-merchant transactions
  const excludePatterns = [
    /TRANSFER\s/i,
    /^WEB\sTXFR\s/i, // Transfer
    /^ATM\s/i,
    /^DEBIT CARD REVERSAL/i,
    /^WITHDRAWAL/i,
    /^DEPOSIT/i,
    /^SURCHARGE/i,
    /^ACH DEBIT/i,
    /^ACH CREDIT/i,
    /ACH PMT\s/i,
    /DIRECT DEP\s/i,
    /^WIRE\s/i,
    /CHECK\s/i,
    /^PAYMENT FROM/i,
    /^PAYMENT TO/i,
    /^FEE/i,
    /^INTEREST/i,
    /ACCTVERIFY/i,
  ];

  if (excludePatterns.some((pattern) => pattern.test(desc))) {
    return null;
  }

  // Extract the merchant part (before store number or extra descriptors)
  // Remove patterns like " #123", " (REF", " - ", etc.
  let merchant = desc
    .replace(
      /^(DBT|REC|POS|DDA|PMT)\s+(CRD|POS|DEB|RTN|SPE|DEBIT|CREDIT)\s+[0-9a-z]+\s+[0-9a-z]+\s+/iu,
      ''
    ) // Replace transaction type and codes
    .replaceAll(/(pietrosanti|jessica|thomas)/gi, '') // remove customer names
    // eslint-disable-next-line sonarjs/slow-regex
    .replace(/\s+(?:#|store)\s*\d+\b/iu, '') // Remove " #123..." (store numbers)
    .replace(/\s\(REF/u, '') // Remove " (REF...)"
    .replace(/\s\d+$/u, '') // Remove trailing digits
    .trim();

  const descriptorIndex = merchant.indexOf(' - ');
  if (descriptorIndex !== -1)
    merchant = merchant.slice(0, descriptorIndex).trim();

  // Clean up common patterns
  merchant = merchant
    // eslint-disable-next-line sonarjs/slow-regex
    .replace(/\/.+$/u, '') // Remove " /..." (URL paths)
    .trim();

  if (!merchant || merchant.length < 2) return null;

  // Normalize to title case (capitalize first letter of each word)
  merchant = toTitleCase(merchant);

  return merchant;
}

export function merchantNameKey(value) {
  return normalizeWords(value)
    .filter(
      (word) =>
        ![
          'at',
          'card',
          'com',
          'company',
          'corp',
          'inc',
          'llc',
          'online',
          'payment',
          'store',
          'the',
        ].includes(word)
    )
    .join(' ');
}

function normalizeWords(value) {
  return String(value ?? '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function toTitleCase(value) {
  return value
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
