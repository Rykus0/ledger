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
