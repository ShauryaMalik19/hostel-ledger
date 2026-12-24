// Turns all data into a backup file and safely back again.
//
// A backup may be broken, edited by hand or not ours at all. So every value is
// checked before anything is replaced, and only the fields listed here are kept.
// Settings such as the UPI ID are left out on purpose.
import { CATEGORIES } from './items.js';
import { ENTRY_TYPES } from './balances.js';
import { ME } from './split.js';
import { daysBetween, toDateText } from './dates.js';

const APP = 'hostel-ledger';
const VERSION = 1; // goes up only if the shape of the file changes
export const DAYS_BETWEEN_BACKUPS = 14;

// ---- What each value must look like ----

const isId = (value) => typeof value === 'string' && /^[0-9a-f-]{36}$/i.test(value);
const isPerson = (value) => value === ME || isId(value);
const isText = (value) => typeof value === 'string' && value.length <= 1000;
const isName = (value) => isText(value) && value.trim() !== '';
const isMoney = (value) => Number.isSafeInteger(value) && value > 0;
const isShare = (value) => Number.isSafeInteger(value) && value >= 0;
const isCategory = (value) => CATEGORIES.includes(value);
const isYesNo = (value) => typeof value === 'boolean';
const isTime = (value) => typeof value === 'string' && value.length <= 40 && !Number.isNaN(Date.parse(value));
// A real day: "2026-02-30" is not one.
const isDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
const orNull = (check) => (value) => value === null || check(value);
// Fields that were added after the first version may be missing.
const maybe = (check) => Object.assign((value) => check(value), { optional: true });
const listOf = (shape) => (value) => Array.isArray(value) && value.length <= 1000 && value.every((one) => pick(one, shape) !== null);

const LINE = { itemId: orNull(isId), name: isText, pricePaise: isMoney, category: isCategory, quantity: (value) => Number.isInteger(value) && value >= 1 && value <= 99 };
const SHARE = { id: isPerson, amountPaise: isShare };
const STAMPS = { id: isId, createdAt: isTime, updatedAt: isTime };

const SHAPES = {
  friends: { ...STAMPS, name: isName, nickname: isText, phone: isText },
  entries: {
    ...STAMPS, friendId: isId, type: (value) => typeof value === 'string' && Object.hasOwn(ENTRY_TYPES, value), amountPaise: isMoney, date: isDate, note: isText,
    category: maybe(orNull(isCategory)), lines: maybe(listOf(LINE)), splitId: maybe(orNull(isId)),
  },
  items: { ...STAMPS, name: isName, pricePaise: isMoney, category: isCategory, pinned: isYesNo },
  splits: { ...STAMPS, totalPaise: isMoney, paidBy: isPerson, includeMe: isYesNo, shares: listOf(SHARE), date: isDate, note: isText, category: isCategory },
};
const NESTED = { lines: LINE, shares: SHARE };

// Copies only the known fields. Returns null if any of them is wrong.
function pick(record, shape) {
  if (typeof record !== 'object' || record === null || Array.isArray(record)) return null;
  const copy = {};
  for (const [key, check] of Object.entries(shape)) {
    if (!Object.hasOwn(record, key)) {
      if (check.optional) continue;
      return null;
    }
    if (!check(record[key])) return null;
    copy[key] = NESTED[key] ? record[key].map((one) => pick(one, NESTED[key])) : record[key];
  }
  return copy;
}

// ---- Saving ----

// `data` is { friends, entries, items, splits }.
export function makeBackup(data, time) {
  const friendIds = new Set(data.friends.map((friend) => friend.id));
  const tidy = {};
  for (const name of Object.keys(SHAPES)) {
    const rows = name === 'entries' ? data.entries.filter((entry) => friendIds.has(entry.friendId)) : data[name];
    tidy[name] = rows.map(({ deletedAt, ...row }) => row);
  }
  return JSON.stringify({ app: APP, version: VERSION, savedAt: time, ...tidy }, null, 1);
}

// ---- Reading ----

// Returns { savedAt, data } or { problem } with a message to show.
export function readBackup(text) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    return { problem: "This file is damaged or isn't a backup." };
  }
  if (typeof file !== 'object' || file === null || file.app !== APP) return { problem: "This isn't a Hostel Ledger backup." };
  if (Number.isInteger(file.version) && file.version > VERSION) return { problem: 'This backup is from a newer version of the app. Update the app first.' };
  if (file.version !== VERSION || !isTime(file.savedAt)) return { problem: 'This backup is damaged.' };

  const data = {};
  for (const [name, shape] of Object.entries(SHAPES)) {
    if (!Array.isArray(file[name])) return { problem: `This backup is damaged: its ${name} are missing.` };
    const ids = new Set();
    data[name] = [];
    for (const [i, record] of file[name].entries()) {
      const copy = pick(record, shape);
      if (!copy || ids.has(copy.id)) return { problem: `This backup is damaged: number ${i + 1} in its ${name} is wrong.` };
      ids.add(copy.id);
      data[name].push({ ...copy, deletedAt: null });
    }
  }
  const friendIds = new Set(data.friends.map((friend) => friend.id));
  if (data.entries.some((entry) => !friendIds.has(entry.friendId))) return { problem: 'This backup is damaged: an entry belongs to a missing friend.' };
  return { savedAt: file.savedAt, data };
}

// ---- Reminder ----

// Days since the last backup, or since the first entry if there never was one.
// Returns null when no reminder is needed yet.
export function backupOverdue(entries, lastBackupAt, todayText) {
  if (entries.length === 0) return null;
  const start = lastBackupAt ?? entries.map((entry) => entry.createdAt).sort()[0];
  const days = daysBetween(toDateText(new Date(start)), todayText);
  return days >= DAYS_BETWEEN_BACKUPS ? days : null;
}
