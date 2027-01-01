import { deleteDB, openDB } from 'idb';
import { generateRandomColor } from './format.js';
import { STORES } from './backup.js';

const DB_NAME = 'ledger';
const DB_VERSION = 7;
let _database = null;

export async function resetDatabase() {
  if (_database) {
    _database.close();
    _database = null;
  }
  await deleteDB(DB_NAME);
}

export async function getDB() {
  if (_database) return _database;
  _database = await openDB(DB_NAME, DB_VERSION, {
    async upgrade(database, oldVersion, newVersion, upgradeTx) {
      // ── v1: Initial schema (runs on first install) ───────────────────
      if (oldVersion === 0) {
        const tx = database.createObjectStore('transactions', {
          keyPath: 'id',
          autoIncrement: true,
        });
        tx.createIndex('by_date', 'date');
        tx.createIndex('by_type', 'type');
        tx.createIndex('by_upload', 'uploadId');

        const cat = database.createObjectStore('categories', {
          keyPath: 'id',
          autoIncrement: true,
        });
        cat.createIndex('by_name', 'name', { unique: true });

        const tag = database.createObjectStore('tags', {
          keyPath: 'id',
          autoIncrement: true,
        });
        tag.createIndex('by_tx', 'txId');
        tag.createIndex('by_category', 'categoryId');
        tag.createIndex('by_tx_cat', ['txId', 'categoryId'], { unique: true });

        database.createObjectStore('uploads', {
          keyPath: 'id',
          autoIncrement: true,
        });
      }

      // ── v2 → v3: Add original_name field to merchants ───────────────
      if (oldVersion < 2) {
        const mer = database.createObjectStore('merchants', {
          keyPath: 'id',
          autoIncrement: true,
        });
        mer.createIndex('by_name', 'name', { unique: true });
        // Add originalName index for lookups during CSV import (unique constraint enforced)
        mer.createIndex('originalName', 'originalName', { unique: true });

        // Add merchantId field to transactions if upgrading from v1
        // Note: Can't modify existing records in upgrade, so we mark them
        // as needing merchant extraction on next data load
      }

      // ── v3 → v4: No change ───────────────

      // ── v6: Recurring items the user has confirmed or dismissed ──────
      if (oldVersion < 6) {
        database.createObjectStore('recurring', {
          keyPath: 'id',
          autoIncrement: true,
        });
      }

      // ── v7: Accounts. Existing data goes to one checking account ─────
      if (oldVersion < 7) {
        const accounts = database.createObjectStore('accounts', {
          keyPath: 'id',
          autoIncrement: true,
        });
        let cursor = await upgradeTx.objectStore('transactions').openCursor();
        if (cursor) {
          const accountId = await accounts.add({
            name: 'Checking',
            kind: 'checking',
          });
          while (cursor) {
            await cursor.update({ ...cursor.value, accountId });
            cursor = await cursor.continue();
          }
          let upload = await upgradeTx.objectStore('uploads').openCursor();
          while (upload) {
            await upload.update({ ...upload.value, accountId });
            upload = await upload.continue();
          }
        }
      }
    },
  });
  return _database;
}

export async function insertTransactions(rows) {
  const database = await getDB();
  const tx = database.transaction('transactions', 'readwrite');
  for (const row of rows) await tx.objectStore('transactions').add(row);
  await tx.done;
}

export async function getTransactions() {
  const database = await getDB();
  return database.getAll('transactions');
}

export async function deleteUpload(uploadId) {
  const database = await getDB();
  const txn = database.transaction(['transactions', 'uploads'], 'readwrite');
  const index = txn.objectStore('transactions').index('by_upload');
  const txIds = [];
  let cursor = await index.openCursor(IDBKeyRange.only(uploadId));
  while (cursor) {
    txIds.push(cursor.primaryKey);
    await cursor.delete();
    cursor = await cursor.continue();
  }
  await txn.objectStore('uploads').delete(uploadId);
  await txn.done;
  if (txIds.length > 0) {
    const tagTxn = database.transaction('tags', 'readwrite');
    const byTx = tagTxn.objectStore('tags').index('by_tx');
    for (const id of txIds) {
      let c = await byTx.openCursor(IDBKeyRange.only(id));
      while (c) {
        await c.delete();
        c = await c.continue();
      }
    }
    await tagTxn.done;
  }
}

export async function getCategories() {
  const database = await getDB();
  return database.getAll('categories');
}

export async function addCategory(name, color = generateRandomColor()) {
  const database = await getDB();
  return database.add('categories', { name, color });
}

// One transaction, so no merchant is left pointing at a deleted category
export async function deleteCategory(id) {
  const database = await getDB();
  const t = database.transaction(
    ['tags', 'categories', 'merchants'],
    'readwrite'
  );
  const index = t.objectStore('tags').index('by_category');
  let c = await index.openCursor(IDBKeyRange.only(id));
  while (c) {
    await c.delete();
    c = await c.continue();
  }

  const merchantStore = t.objectStore('merchants');
  for (const merchant of await merchantStore.getAll()) {
    if (merchant.categoryId === id) {
      await merchantStore.put({ ...merchant, categoryId: null });
    }
  }
  await t.objectStore('categories').delete(id);
  await t.done;
}

export async function updateCategory(id, name, color) {
  const database = await getDB();
  const tx = database.transaction(['categories'], 'readwrite');
  const store = tx.objectStore('categories');
  const category = { id, name, color };
  await store.put(category);
  await tx.done;
}

export async function getAllTags() {
  const database = await getDB();
  return database.getAll('tags');
}

// A transaction has at most one direct category, so these clear every row for it
// (including extras saved before that rule) in a single transaction
async function replaceTags(txId, categoryId) {
  const database = await getDB();
  const t = database.transaction('tags', 'readwrite');
  for (const key of await t.store.index('by_tx').getAllKeys(txId)) {
    await t.store.delete(key);
  }
  if (categoryId !== null) await t.store.add({ txId, categoryId });
  await t.done;
}

export async function tagTransaction(txId, categoryId) {
  await replaceTags(txId, categoryId);
}

export async function untagTransaction(txId) {
  await replaceTags(txId, null);
}

export async function logUpload(fileName, rowCount, accountId) {
  const database = await getDB();
  return database.add('uploads', {
    fileName,
    rowCount,
    accountId,
    uploadedAt: new Date().toISOString(),
  });
}

export async function getUploads() {
  const database = await getDB();
  return database.getAll('uploads');
}

export async function getMerchants() {
  const database = await getDB();
  return database.getAll('merchants');
}

export async function addMerchant(
  name,
  color = generateRandomColor(),
  categoryId = null
) {
  const database = await getDB();
  const tx = database.transaction('merchants', 'readwrite');
  const all = await tx.store.getAll();
  const merchant = { name, color, categoryId };
  // A renamed merchant may still own this as its original (unique) name
  if (!all.some((m) => m.originalName === name)) merchant.originalName = name;
  const id = await tx.store.add(merchant);
  await tx.done;
  return id;
}

export async function updateMerchant(id, name, color, categoryId) {
  const database = await getDB();
  const tx = database.transaction(['merchants'], 'readwrite');
  const store = tx.objectStore('merchants');
  const existing = await store.get(id);
  // Keep originalName and any other stored fields; imports match on them
  await store.put({ ...existing, id, name, color, categoryId });
  await tx.done;
}

// One transaction, so a failed merge changes nothing
export async function mergeMerchants(targetId, sourceIds, aliases) {
  const database = await getDB();
  const tx = database.transaction(
    ['merchants', 'transactions', 'recurring'],
    'readwrite'
  );
  const merchantStore = tx.objectStore('merchants');
  const txStore = tx.objectStore('transactions');

  const target = await merchantStore.get(targetId);
  if (!target) {
    throw new Error('The merchant to keep no longer exists.');
  }
  await merchantStore.put({ ...target, aliases });

  const allTxs = await txStore.getAll();
  for (const transaction of allTxs) {
    if (sourceIds.includes(transaction.merchantId)) {
      await txStore.put({ ...transaction, merchantId: targetId });
    }
  }
  for (const id of sourceIds) await merchantStore.delete(id);

  // The merged merchant keeps one saved recurring item, preferring a confirmed one
  const recurringStore = tx.objectStore('recurring');
  const all = await recurringStore.getAll();
  const own = all.find((r) => r.merchantId === targetId);
  const theirs = all.filter((r) => sourceIds.includes(r.merchantId));
  const confirmed = [own, ...theirs].find((r) => r?.status === 'confirmed');
  const kept = confirmed ?? own;
  for (const record of [own, ...theirs]) {
    if (record && record !== kept) await recurringStore.delete(record.id);
  }
  if (kept) await recurringStore.put({ ...kept, merchantId: targetId });
  await tx.done;
}

export async function deleteMerchant(id) {
  const database = await getDB();
  const tx = database.transaction('transactions', 'readwrite');
  const allTxs = await tx.objectStore('transactions').getAll();
  for (const transaction of allTxs) {
    if (transaction.merchantId === id) {
      transaction.merchantId = null;
      await tx.objectStore('transactions').put(transaction);
    }
  }
  await tx.done;
  await database.delete('merchants', id);
  for (const record of await database.getAll('recurring')) {
    if (record.merchantId === id) {
      await database.delete('recurring', record.id);
    }
  }
}

export async function updateTransactionMerchant(txId, merchantId) {
  const database = await getDB();
  const tx = database.transaction('transactions', 'readwrite');
  const transaction = await tx.objectStore('transactions').get(txId);
  if (transaction) {
    transaction.merchantId = merchantId;
    await tx.objectStore('transactions').put(transaction);
  }
  await tx.done;
}

export async function clearAll() {
  const database = await getDB();
  const t = database.transaction(STORES, 'readwrite');
  await Promise.all(STORES.map((s) => t.objectStore(s).clear()));
  await t.done;
}

// One transaction, so the snapshot is consistent across stores
export async function readAll() {
  const database = await getDB();
  const t = database.transaction(STORES);
  const records = await Promise.all(
    STORES.map((s) => t.objectStore(s).getAll())
  );
  return Object.fromEntries(STORES.map((s, index) => [s, records[index]]));
}

// Replaces everything. Any failure aborts, leaving the existing data untouched.
export async function replaceAll(data) {
  const database = await getDB();
  const t = database.transaction(STORES, 'readwrite');
  try {
    for (const name of STORES) {
      const store = t.objectStore(name);
      await store.clear();
      for (const record of data[name]) await store.add(record);
    }
    await t.done;
  } catch (error) {
    t.done.catch(() => {});
    try {
      t.abort();
    } catch {
      // Already aborted by the failed request
    }
    throw error;
  }
}

export async function getRecurring() {
  const database = await getDB();
  return database.getAll('recurring');
}

export async function saveRecurring(record) {
  const database = await getDB();
  await database.put('recurring', record);
}

export async function deleteRecurring(id) {
  const database = await getDB();
  await database.delete('recurring', id);
}

export async function getAccounts() {
  const database = await getDB();
  return database.getAll('accounts');
}

export async function saveAccount(account) {
  const database = await getDB();
  return database.put('accounts', account);
}

export async function deleteAccount(id) {
  const database = await getDB();
  await database.delete('accounts', id);
}

export async function setUploadAccount(uploadId, accountId) {
  const database = await getDB();
  const t = database.transaction(['uploads', 'transactions'], 'readwrite');
  const uploads = t.objectStore('uploads');
  await uploads.put({ ...(await uploads.get(uploadId)), accountId });
  const index = t.objectStore('transactions').index('by_upload');
  for (const record of await index.getAll(uploadId)) {
    await t.objectStore('transactions').put({ ...record, accountId });
  }
  await t.done;
}

/** `override` is true, false, or null to follow the rules again. */
export async function setTransferOverride(txId, override) {
  const database = await getDB();
  const t = database.transaction('transactions', 'readwrite');
  const record = await t.store.get(txId);
  if (record) {
    if (override === null) delete record.transferOverride;
    else record.transferOverride = override;
    await t.store.put(record);
  }
  await t.done;
}
