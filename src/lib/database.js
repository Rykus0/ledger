import { openDB } from 'idb';

const DB_NAME = 'ledger';
const DB_VERSION = 1;
let _database = null;

export async function getDB() {
  if (_database) return _database;
  _database = await openDB(DB_NAME, DB_VERSION, {
    upgrade(database) {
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

export async function addCategory(name, color = '#2a4a7f') {
  const database = await getDB();
  return database.add('categories', { name, color });
}

export async function deleteCategory(id) {
  const database = await getDB();
  const t = database.transaction('tags', 'readwrite');
  const index = t.objectStore('tags').index('by_category');
  let c = await index.openCursor(IDBKeyRange.only(id));
  while (c) {
    await c.delete();
    c = await c.continue();
  }
  await t.done;
  await database.delete('categories', id);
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

export async function tagTransaction(txId, categoryId) {
  const database = await getDB();
  const ex = await database.getFromIndex('tags', 'by_tx_cat', [
    txId,
    categoryId,
  ]);
  if (ex) return ex.id;
  return database.add('tags', { txId, categoryId });
}

export async function untagTransaction(txId, categoryId) {
  const database = await getDB();
  const ex = await database.getFromIndex('tags', 'by_tx_cat', [
    txId,
    categoryId,
  ]);
  if (ex) await database.delete('tags', ex.id);
}

export async function logUpload(fileName, rowCount) {
  const database = await getDB();
  return database.add('uploads', {
    fileName,
    rowCount,
    uploadedAt: new Date().toISOString(),
  });
}

export async function getUploads() {
  const database = await getDB();
  return database.getAll('uploads');
}

export async function clearAll() {
  const database = await getDB();
  const stores = ['transactions', 'categories', 'tags', 'uploads'];
  const t = database.transaction(stores, 'readwrite');
  await Promise.all(stores.map((s) => t.objectStore(s).clear()));
  await t.done;
}
