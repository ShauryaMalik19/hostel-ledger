// All storage code lives here. The rest of the app only calls the exported
// functions, so this file can later be swapped for Supabase or Firebase.
//
// Deleting never removes a record. It fills in deletedAt, which makes Undo easy.

const DB_NAME = 'hostel-ledger';
const DB_VERSION = 4;

let opening = null;

function openDb() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    // Runs on first use, and again whenever DB_VERSION goes up. Later versions
    // add to what is here and never remove it, so an update keeps all data.
    request.onupgradeneeded = (event) => {
      if (event.oldVersion < 1) {
        request.result.createObjectStore('friends', { keyPath: 'id' });
        request.result.createObjectStore('entries', { keyPath: 'id' }).createIndex('friendId', 'friendId');
      }
      if (event.oldVersion < 2) request.result.createObjectStore('items', { keyPath: 'id' });
      if (event.oldVersion < 3) request.result.createObjectStore('splits', { keyPath: 'id' });
      if (event.oldVersion < 4) request.result.createObjectStore('settings', { keyPath: 'key' });
    };
    request.onsuccess = () => {
      const db = request.result;
      // Let go if a newer version of the app opens in another tab.
      db.onversionchange = () => { db.close(); opening = null; };
      db.onclose = () => { opening = null; };
      resolve(db);
    };
    request.onerror = () => { opening = null; reject(request.error); };
  });
  return opening;
}

// Runs some work as one transaction: either all of it is saved or none of it.
async function transact(stores, mode, work) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    let result;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error ?? new Error('Saving was cancelled'));
    work(tx, (value) => { result = value; });
  });
}

const now = () => new Date().toISOString();

async function readAll(store) {
  const rows = await transact([store], 'readonly', (tx, done) => {
    const request = tx.objectStore(store).getAll();
    request.onsuccess = () => done(request.result);
  });
  return rows.filter((row) => !row.deletedAt);
}

async function readOne(store, id) {
  const row = await transact([store], 'readonly', (tx, done) => {
    const request = tx.objectStore(store).get(id);
    request.onsuccess = () => done(request.result);
  });
  return row && !row.deletedAt ? row : null;
}

// Adds a record, or changes an old one if `fields` has an id.
// Returns the record from before (null if new) and the record from after.
function write(store, fields) {
  return transact([store], 'readwrite', (tx, done) => {
    const table = tx.objectStore(store);
    const save = (before) => {
      const time = now();
      const after = before
        ? { ...before, ...fields, updatedAt: time }
        : { ...fields, id: crypto.randomUUID(), createdAt: time, updatedAt: time, deletedAt: null };
      table.put(after);
      done({ before, after });
    };
    if (!fields.id) return save(null);
    const request = table.get(fields.id);
    request.onsuccess = () => (request.result ? save(request.result) : tx.abort());
  });
}

// Puts an old version of a record back exactly as it was, without any fields added since.
function restore(store, before) {
  return transact([store], 'readwrite', (tx) => {
    tx.objectStore(store).put({ ...before, updatedAt: now() });
  });
}

// ---- Friends ----

export const listFriends = () => readAll('friends');
export const getFriend = (id) => readOne('friends', id);

export function saveFriend({ id, name, nickname, phone }) {
  return write('friends', { ...(id && { id }), name, nickname, phone });
}

// Deletes a friend and all their entries together. Returns a function that undoes it.
export async function deleteFriend(id) {
  const time = now();
  const entryIds = await setDeleted(id, time, (entry) => !entry.deletedAt);
  return () => setDeleted(id, null, (entry) => entryIds.includes(entry.id));
}

function setDeleted(friendId, deletedAt, shouldChange) {
  return transact(['friends', 'entries'], 'readwrite', (tx, done) => {
    const updatedAt = now();
    const friends = tx.objectStore('friends');
    const entries = tx.objectStore('entries');
    const changed = [];
    const friendRequest = friends.get(friendId);
    friendRequest.onsuccess = () => friends.put({ ...friendRequest.result, deletedAt, updatedAt });
    const entryRequest = entries.index('friendId').getAll(friendId);
    entryRequest.onsuccess = () => {
      for (const entry of entryRequest.result.filter(shouldChange)) {
        entries.put({ ...entry, deletedAt, updatedAt });
        changed.push(entry.id);
      }
      done(changed);
    };
  });
}

// ---- Entries ----

export const listEntries = () => readAll('entries');
export const getEntry = (id) => readOne('entries', id);

// Saves an entry. Returns a function that undoes it.
export async function saveEntry({ id, friendId, type, amountPaise, date, note, category, lines, splitId = null }) {
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) throw new Error('Amount must be whole paise above zero');
  const { before, after } = await write('entries', id
    ? { id, type, amountPaise, date, note, ...(category !== undefined && { category }), ...(lines && { lines }) }
    : { friendId, type, amountPaise, date, note, category: category ?? null, lines: lines ?? [], splitId });
  return () => (before ? restore('entries', before) : write('entries', { id: after.id, deletedAt: now() }));
}

// Saves an entry and, if `item` is given, a new saved item with it.
// Returns one function that undoes both.
export async function saveEntryAndItem(entry, item) {
  const undoItem = item ? await saveItem(item) : null;
  let undoEntry;
  try {
    undoEntry = await saveEntry(entry);
  } catch (error) {
    await undoItem?.();
    throw error;
  }
  return async () => {
    await undoEntry();
    await undoItem?.();
  };
}

export async function deleteEntry(id) {
  await write('entries', { id, deletedAt: now() });
  return () => write('entries', { id, deletedAt: null });
}

// ---- Settings ----
// These stay on this device and are never part of a backup.

export async function getSetting(key) {
  const row = await readOne('settings', key);
  return row ? row.value : null;
}

export function saveSetting(key, value) {
  return transact(['settings'], 'readwrite', (tx) => {
    tx.objectStore('settings').put({ key, value, updatedAt: now() });
  });
}

// ---- Backup ----

const BACKED_UP = ['friends', 'entries', 'items', 'splits'];

export async function readAllData() {
  const lists = await Promise.all(BACKED_UP.map(readAll));
  return Object.fromEntries(BACKED_UP.map((store, i) => [store, lists[i]]));
}

// Puts a backup in place of everything here, all together or not at all.
// Settings stay. Returns a function that brings the old data back.
export async function replaceAllData(data) {
  const old = await swapData(data);
  return () => swapData(old);
}

function swapData(data) {
  return transact(BACKED_UP, 'readwrite', (tx, done) => {
    const old = {};
    done(old);
    for (const store of BACKED_UP) {
      const table = tx.objectStore(store);
      const request = table.getAll();
      request.onsuccess = () => {
        old[store] = request.result;
        table.clear();
        for (const row of data[store]) table.put(row);
      };
    }
  });
}

// ---- Splits ----

export const listSplits = () => readAll('splits');

// Saves the whole bill and the entries it adds, all together or not at all.
// Returns a function that undoes everything.
export async function saveSplit({ totalPaise, paidBy, includeMe, shares, date, note, category }, entries) {
  if (shares.reduce((sum, share) => sum + share.amountPaise, 0) !== totalPaise) throw new Error('Shares must add up to the total');
  if (entries.length === 0 || entries.some((entry) => !Number.isSafeInteger(entry.amountPaise) || entry.amountPaise <= 0)) {
    throw new Error('Amounts must be whole paise above zero');
  }
  const time = now();
  const stamp = () => ({ id: crypto.randomUUID(), createdAt: time, updatedAt: time, deletedAt: null });
  const split = { ...stamp(), totalPaise, paidBy, includeMe, shares, date, note, category };
  const rows = entries.map(({ friendId, type, amountPaise, lines }) =>
    ({ ...stamp(), friendId, type, amountPaise, date, note: '', lines, splitId: split.id }));
  const putAll = (change) => transact(['splits', 'entries'], 'readwrite', (tx) => {
    tx.objectStore('splits').put({ ...split, ...change });
    for (const row of rows) tx.objectStore('entries').put({ ...row, ...change });
  });
  await putAll({});
  return () => putAll({ deletedAt: now(), updatedAt: now() });
}

// ---- Saved items ----

export const listItems = () => readAll('items');
export const getItem = (id) => readOne('items', id);

// Saves an item. Returns a function that undoes it.
export async function saveItem({ id, name, pricePaise, category }) {
  if (!Number.isSafeInteger(pricePaise) || pricePaise <= 0) throw new Error('Price must be whole paise above zero');
  const { before, after } = await write('items', id
    ? { id, name, pricePaise, category }
    : { name, pricePaise, category, pinned: false });
  return () => (before ? restore('items', before) : write('items', { id: after.id, deletedAt: now() }));
}

export const pinItem = (id, pinned) => write('items', { id, pinned });

export async function deleteItem(id) {
  await write('items', { id, deletedAt: now() });
  return () => write('items', { id, deletedAt: null });
}
