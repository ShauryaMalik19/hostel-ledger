// Searching all entries, and adding up spending from them.
import { ENTRY_TYPES, unpaidEntries } from './balances.js';
import { entryText } from './items.js';
import { matchesFriend, normalise } from './search.js';
import { ME } from './split.js';

const isExpense = (entry) => entry.type === 'i_paid' || entry.type === 'they_paid';

// How much of an entry belongs to each category: [['Food', 6000], ['Travel', 5000]].
// Paybacks have no category.
export function categoryParts(entry) {
  if (!isExpense(entry)) return [];
  if (!entry.lines?.length) return [[entry.category ?? 'Other', entry.amountPaise]];
  return entry.lines.map((line) => [line.category ?? 'Other', line.pricePaise * line.quantity]);
}

// Newest first. On the same day, the one added last comes first.
export const newestFirst = (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

// Every filter is optional. `friends` is a Map of id -> friend.
export function filterEntries(entries, friends, { query = '', friendId = '', category = '', month = '' } = {}) {
  const words = normalise(query).split(' ').filter(Boolean);
  return entries.filter((entry) => {
    const friend = friends.get(entry.friendId);
    if (!friend) return false;
    if (friendId && entry.friendId !== friendId) return false;
    if (month && !entry.date.startsWith(month)) return false;
    if (category && !categoryParts(entry).some(([name]) => name === category)) return false;
    const text = normalise(`${entryText(entry)} ${ENTRY_TYPES[entry.type].label}`);
    return words.every((word) => text.includes(word) || matchesFriend(friend, word));
  }).sort(newestFirst);
}

// The months that have something in them, newest first: ["2026-12", "2026-11"].
export function monthsOf(records) {
  return [...new Set(records.map((record) => record.date.slice(0, 7)))].sort().reverse();
}

// What I paid in a month, by category, biggest first: what I paid for friends,
// plus my own share of bills I paid and split.
export function spendingByCategory(entries, splits, month) {
  const totals = new Map();
  const add = (category, paise) => { if (paise > 0) totals.set(category, (totals.get(category) ?? 0) + paise); };
  for (const entry of entries) {
    if (entry.type !== 'i_paid' || !entry.date.startsWith(month)) continue;
    for (const [category, paise] of categoryParts(entry)) add(category, paise);
  }
  // A split whose entries were all deleted no longer counts.
  const inUse = new Set(entries.map((entry) => entry.splitId));
  for (const split of splits) {
    if (split.paidBy !== ME || !split.date.startsWith(month) || !inUse.has(split.id)) continue;
    add(split.category, split.shares.find((share) => share.id === ME)?.amountPaise ?? 0);
  }
  return [...totals].map(([category, paise]) => ({ category, paise })).sort((a, b) => b.paise - a.paise);
}

// Friends who owe me, the one waiting longest first.
export function owingLongest(friends, entries) {
  return friends.map((friend) => {
    const unpaid = unpaidEntries(entries.filter((entry) => entry.friendId === friend.id));
    return { friend, since: unpaid[0]?.date };
  }).filter((row) => row.since).sort((a, b) => a.since.localeCompare(b.since));
}
