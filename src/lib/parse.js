/**
 * parse.js — CSV → transaction objects
 *
 * Expected columns (Webster Bank export):
 *   Date, Type, Description, Debit, Credit, Check Number, Balance
 */
import Papa from 'papaparse'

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
      transformHeader: h => h.trim(),
      complete({ data, errors }) {
        const parseErrors = errors.map(e => `Row ${e.row}: ${e.message}`)
        const rows = []
        for (const raw of data) {
          const row = normalizeRow(raw, uploadId)
          if (row) rows.push(row)
        }
        resolve({ rows, errors: parseErrors })
      },
      error(err) {
        resolve({ rows: [], errors: [err.message] })
      },
    })
  })
}

function parseAmount(str) {
  if (!str || str.trim() === '') return null
  return parseFloat(str.replace(/[$,]/g, '')) || null
}

function normalizeRow(raw, uploadId) {
  // Flexible header matching
  const get = (candidates) => {
    for (const k of candidates) {
      const found = Object.keys(raw).find(h => h.toLowerCase().replace(/\s+/g,'') === k)
      if (found) return raw[found]?.trim() ?? ''
    }
    return ''
  }

  const dateStr = get(['date'])
  if (!dateStr) return null

  const date = new Date(dateStr)
  if (isNaN(date)) return null

  const debit  = parseAmount(get(['debit']))
  const credit = parseAmount(get(['credit']))
  const amount = credit ?? (debit != null ? -debit : 0)

  return {
    uploadId,
    date:        date.toISOString().slice(0, 10), // YYYY-MM-DD
    year:        date.getFullYear(),
    month:       date.getMonth() + 1,             // 1–12
    type:        get(['type']).toUpperCase() || (credit ? 'CREDIT' : 'DEBIT'),
    description: get(['description']),
    debit,
    credit,
    amount,                                        // positive = inflow, negative = outflow
    balance:     parseAmount(get(['balance'])),
    checkNumber: get(['checknumber', 'check#', 'checkno']) || null,
  }
}
