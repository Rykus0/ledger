import { openDB } from 'idb';

const DB_NAME = 'ledger';
const DB_VERSION = 1;
let _db = null;

export async function getDB() {
  if (_db) return _db;
  _db = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      const tx = db.createObjectStore('transactions', {
        keyPath: 'id',
        autoIncrement: true,
      });
      tx.createIndex('by_date', 'date');
      tx.createIndex('by_type', 'type');
      tx.createIndex('by_upload', 'uploadId');

      const cat = db.createObjectStore('categories', {
        keyPath: 'id',
        autoIncrement: true,
      });
      cat.createIndex('by_name', 'name', { unique: true });

      const tag = db.createObjectStore('tags', {
        keyPath: 'id',
        autoIncrement: true,
      });
      tag.createIndex('by_tx', 'txId');
      tag.createIndex('by_category', 'categoryId');
      tag.createIndex('by_tx_cat', ['txId', 'categoryId'], { unique: true });

      db.createObjectStore('uploads', { keyPath: 'id', autoIncrement: true });
    },
  });
  return _db;
}

export async function insertTransactions(rows) {
  const db = await getDB();
  const tx = db.transaction('transactions', 'readwrite');
  for (const row of rows) await tx.objectStore('transactions').add(row);
  await tx.done;
}

export async function getTransactions() {
  return (await getDB()).getAll('transactions');
}

export async function deleteUpload(uploadId) {
  const db = await getDB();
  const txn = db.transaction(['transactions', 'uploads'], 'readwrite');
  const idx = txn.objectStore('transactions').index('by_upload');
  const txIds = [];
  let cursor = await idx.openCursor(IDBKeyRange.only(uploadId));
  while (cursor) {
    txIds.push(cursor.primaryKey);
    await cursor.delete();
    cursor = await cursor.continue();
  }
  await txn.objectStore('uploads').delete(uploadId);
  await txn.done;
  if (txIds.length) {
    const tagTxn = db.transaction('tags', 'readwrite');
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
  return (await getDB()).getAll('categories');
}

export async function addCategory(name, color = '#2a4a7f') {
  return (await getDB()).add('categories', { name, color });
}

export async function deleteCategory(id) {
  const db = await getDB();
  const t = db.transaction('tags', 'readwrite');
  const idx = t.objectStore('tags').index('by_category');
  let c = await idx.openCursor(IDBKeyRange.only(id));
  while (c) {
    await c.delete();
    c = await c.continue();
  }
  await t.done;
  await db.delete('categories', id);
}

export async function getAllTags() {
  return (await getDB()).getAll('tags');
}

export async function tagTransaction(txId, categoryId) {
  const db = await getDB();
  const ex = await db.getFromIndex('tags', 'by_tx_cat', [txId, categoryId]);
  if (ex) return ex.id;
  return db.add('tags', { txId, categoryId });
}

export async function untagTransaction(txId, categoryId) {
  const db = await getDB();
  const ex = await db.getFromIndex('tags', 'by_tx_cat', [txId, categoryId]);
  if (ex) await db.delete('tags', ex.id);
}

export async function logUpload(fileName, rowCount) {
  return (await getDB()).add('uploads', {
    fileName,
    rowCount,
    uploadedAt: new Date().toISOString(),
  });
}

export async function getUploads() {
  return (await getDB()).getAll('uploads');
}

export async function clearAll() {
  const db = await getDB();
  const stores = ['transactions', 'categories', 'tags', 'uploads'];
  const t = db.transaction(stores, 'readwrite');
  await Promise.all(stores.map((s) => t.objectStore(s).clear()));
  await t.done;
}
