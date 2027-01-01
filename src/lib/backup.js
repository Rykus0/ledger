// Backup file format: every IndexedDB store, with ids kept so links survive.

export const STORES = [
  'transactions',
  'categories',
  'tags',
  'uploads',
  'merchants',
  'recurring',
  'accounts',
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

// Backups made before accounts existed: everything goes to one checking account
function addDefaultAccount(data) {
  if (data.accounts) return;
  data.accounts = [];
  if (!data.transactions?.length) return;
  data.accounts.push({ id: 1, name: 'Checking', kind: 'checking' });
  for (const record of [...data.transactions, ...(data.uploads ?? [])]) {
    record.accountId = 1;
  }
}

function addCategoryHierarchy(data) {
  if (!data.categories?.length) return;
  const hasHierarchy = data.categories.some(
    (category) => category.parentId !== undefined
  );
  if (hasHierarchy) return;

  const parentId =
    Math.max(0, ...data.categories.map((category) => category.id)) + 1;
  data.categories.push({
    id: parentId,
    name: 'Previously Used',
    color: '#888888',
    parentId: null,
  });
  for (const category of data.categories) {
    if (category.id !== parentId) category.parentId = parentId;
  }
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
  if (backup.data) {
    backup.data.recurring ??= [];
    addDefaultAccount(backup.data);
    addCategoryHierarchy(backup.data);
  }
  const complete = STORES.every(
    (store) =>
      Array.isArray(backup.data?.[store]) &&
      backup.data[store].every((record) => Number.isInteger(record?.id))
  );
  if (!complete) throw new Error('This backup is incomplete or damaged.');
  return backup;
}
