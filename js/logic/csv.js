// A table of all entries for Excel or Google Sheets.
import { ENTRY_TYPES, effectOf } from './balances.js';
import { categoryParts, newestFirst } from './history.js';
import { entryText } from './items.js';

function cell(value) {
  let text = String(value);
  // A spreadsheet would run text like "=1+1" as a formula. The ' keeps it as text.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// 4050 -> 40.5. Rounded to two decimals only here, for the spreadsheet.
const rupees = (paise) => Number((paise / 100).toFixed(2));

export function makeCsv(entries, friends) {
  const names = new Map(friends.map((friend) => [friend.id, friend.name]));
  const rows = entries.filter((entry) => names.has(entry.friendId)).sort(newestFirst).map((entry) => [
    entry.date,
    names.get(entry.friendId),
    ENTRY_TYPES[entry.type].label,
    entryText(entry),
    [...new Set(categoryParts(entry).map(([category]) => category))].join(', '),
    rupees(entry.amountPaise),
    rupees(effectOf(entry)),
  ]);
  const header = ['Date', 'Friend', 'What happened', 'For', 'Category', 'Amount (₹)', 'Change to what they owe me (₹)'];
  // The first character tells Excel that the file is UTF-8, so ₹ and other scripts show correctly.
  return `\uFEFF${[header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
}
