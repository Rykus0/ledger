// Backup file format: every IndexedDB store, with ids kept so links survive.

export const STORES = [
  'transactions',
  'categories',
  'tags',
  'uploads',
  'merchants',
  'recurring',
];

const FORMAT = 'ledger-backup';
const VERSION = 1;

export function serializeBackup(data) {
  return JSON.stringify({
    format: FORMAT,
    version: VERSION,
    createdAt: new Date().toISOString(),
    data,
  });
}

/** Parse and validate a backup file. Throws with a readable message. */
export function parseBackup(text) {
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new Error('This is not a valid backup file.');
  }
  if (backup?.format !== FORMAT) {
    throw new Error('This is not a Ledger backup file.');
  }
  if (backup.version !== VERSION) {
    throw new Error('This backup version is not supported.');
  }
  // Backups made before recurring items existed
  if (backup.data) backup.data.recurring ??= [];
  const complete = STORES.every(
    (store) =>
      Array.isArray(backup.data?.[store]) &&
      backup.data[store].every((record) => Number.isInteger(record?.id))
  );
  if (!complete) throw new Error('This backup is incomplete or damaged.');
  return backup;
}
