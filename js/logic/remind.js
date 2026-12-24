import { effectOf, unpaidEntries } from './balances.js';
import { entryText } from './items.js';
import { formatPaise } from './money.js';

const THINGS_SHOWN = 3;

// "a", "a and b", "a, b and c"
function joinWords(words) {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}

// A polite message to start from. It can be edited before sending.
export function reminderText(firstName, entries) {
  const balance = entries.reduce((sum, entry) => sum + effectOf(entry), 0);
  const things = unpaidEntries(entries).filter((entry) => entry.type === 'i_paid').reverse().map(entryText).filter(Boolean);
  const shown = [...new Set(things)];
  const list = joinWords([...shown.slice(0, THINGS_SHOWN), ...(shown.length > THINGS_SHOWN ? ['a few other things'] : [])]);
  return `Hi ${firstName}, a small reminder about the ${formatPaise(balance)}${list && ` for ${list}`}. `
    + "Please send it whenever it's convenient. Thank you!";
}

// The number with its country code and no symbols, as WhatsApp wants it.
// A 10-digit number is taken as Indian.
export function whatsappNumber(phone) {
  const digits = (phone ?? '').replace(/\D/g, '');
  if ((phone ?? '').trim().startsWith('+')) return digits;
  const plain = digits.replace(/^0+/, '');
  return plain.length === 10 ? `91${plain}` : plain;
}

// Opens a chat with the message typed in. Nothing is sent until I press send there.
// Without a number, WhatsApp asks who to send it to.
export function whatsappLink(phone, text) {
  return `https://wa.me/${whatsappNumber(phone)}?text=${encodeURIComponent(text)}`;
}
