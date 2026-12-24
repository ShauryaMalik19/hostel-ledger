import { normalise } from './search.js';

// A fixed list, so spending by category adds up neatly later.
export const CATEGORIES = ['Food', 'Drinks', 'Travel', 'Groceries', 'Fun', 'Bills', 'Other'];

export const MAX_QUANTITY = 99;

// Pinned items first, then A to Z.
export function sortItems(items) {
  return [...items].sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.name.localeCompare(b.name));
}

// Finds a saved item with the same name, ignoring capitals and extra spaces.
export function findSameItem(items, name, ownId) {
  return items.find((item) => item.id !== ownId && normalise(item.name) === normalise(name));
}

// The message to show when a note can't become a saved item's name, or '' if it can.
export function newItemProblem(items, name) {
  if (!name) return 'Enter a name for the item.';
  if (name.length > 60) return 'Item names can have up to 60 letters.';
  return findSameItem(items, name) ? 'You already have an item with this name.' : '';
}

// One line of an entry. It copies the item's details as they are right now,
// so changing the item's price later cannot change an old entry.
export function makeLine(item, quantity) {
  return { itemId: item.id, name: item.name, pricePaise: item.pricePaise, category: item.category, quantity };
}

// A line for something that is not a saved item.
export function makeCustomLine({ name, pricePaise, category = 'Other' }) {
  return { itemId: null, name, pricePaise, category, quantity: 1 };
}

export function linesTotal(lines) {
  return lines.reduce((sum, line) => sum + line.pricePaise * line.quantity, 0);
}

// "Maggi × 2, Auto"
export function describeLines(lines) {
  return lines.map(({ name, quantity }) => `${name || 'Custom amount'}${quantity > 1 ? ` × ${quantity}` : ''}`).join(', ');
}

// What an entry was for, or '' if nothing was written down.
export function entryText(entry) {
  return [describeLines(entry.lines ?? []), entry.note].filter(Boolean).join(', ');
}

// The newest "I paid for them" entry whose friend is still here.
// One share of a split is left out, because repeating it alone makes little sense.
export function findLastExpense(entries, friends) {
  const ids = new Set(friends.map((friend) => friend.id));
  return entries.filter((entry) => entry.type === 'i_paid' && !entry.splitId && ids.has(entry.friendId))
    .reduce((last, entry) => (!last || entry.createdAt > last.createdAt ? entry : last), null);
}

// The lines for buying the same things again. If an item was changed since then,
// its new name and price are used, because that is what it costs today.
export function repeatLines(entry, items) {
  if (!entry.lines?.length) return [makeCustomLine({ name: entry.note, pricePaise: entry.amountPaise, category: entry.category ?? 'Other' })];
  return entry.lines.map((line) => {
    const item = items.find((one) => one.id === line.itemId);
    return item && item.updatedAt > entry.createdAt ? makeLine(item, line.quantity) : { ...line };
  });
}
