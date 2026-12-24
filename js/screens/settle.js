// Settle up and Remind: a list of friends to choose from, then a screen for one friend.
import { getFriend, listFriends, listEntries } from '../db.js';
import { h, pageHeader, emptyMessage, friendRow, field } from '../ui.js';
import { entryFormScreen } from './entry-form.js';
import { balanceOf, balancesByFriend } from '../logic/balances.js';
import { formatPaise } from '../logic/money.js';
import { reminderText, whatsappLink } from '../logic/remind.js';
import { shortName } from '../logic/search.js';

// Friends whose balance passes the test, biggest first.
async function friendList({ title, help, path, wanted, empty }) {
  const [friends, entries] = await Promise.all([listFriends(), listEntries()]);
  const balances = balancesByFriend(entries);
  const rows = friends.map((friend) => ({ friend, balance: balances.get(friend.id) ?? 0 }))
    .filter(({ balance }) => wanted(balance))
    .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));
  return h('div', { class: 'screen' },
    pageHeader({ title, help, parent: '/' }),
    h('section', { class: 'panel list-panel', 'aria-label': 'Friends' }, rows.length > 0
      ? h('ul', { class: 'rows' }, rows.map(({ friend, balance }) => friendRow(friend, balance, `#${path}/${friend.id}`)))
      : emptyMessage(...empty)));
}

export const settleListScreen = () => friendList({
  title: 'Settle up',
  help: 'Choose who paid, or who you paid.',
  path: '/settle',
  wanted: (balance) => balance !== 0,
  empty: ['All settled', 'No one owes anyone right now.'],
});

export const remindListScreen = () => friendList({
  title: 'Remind',
  help: 'Choose a friend to write to.',
  path: '/remind',
  wanted: (balance) => balance > 0,
  empty: ['No one to remind', 'No one owes you right now.'],
});

const settledScreen = (title, friend, parent) => h('div', { class: 'screen' },
  pageHeader({ title, help: `With ${friend.name}`, parent }),
  h('section', { class: 'panel list-panel' }, emptyMessage('Nothing owed to you', `${friend.name} doesn't owe you anything right now.`)));

async function friendAndEntries(id) {
  const [friend, all] = await Promise.all([getFriend(id), listEntries()]);
  const entries = all.filter((entry) => entry.friendId === id);
  return { friend, entries, balance: balanceOf(entries) };
}

export async function settleScreen({ id }) {
  const { friend, balance } = await friendAndEntries(id);
  if (!friend) return null;
  if (balance === 0) {
    return h('div', { class: 'screen' },
      pageHeader({ title: 'Settle up', help: `With ${friend.name}`, parent: '/settle' }),
      h('section', { class: 'panel list-panel' }, emptyMessage('All settled', `You and ${friend.name} don't owe each other anything.`)));
  }
  return entryFormScreen({ id, type: balance > 0 ? 'they_paid_back' : 'i_paid_back', settle: true });
}

export async function remindScreen({ id }) {
  const [{ friend, entries, balance }, friends] = await Promise.all([friendAndEntries(id), listFriends()]);
  if (!friend) return null;
  if (balance <= 0) return settledScreen('Remind', friend, '/remind');

  const message = field({
    label: 'Message',
    hint: friend.phone ? 'WhatsApp opens with this typed in. You press send there.'
      : `No phone number saved for ${friend.name}, so WhatsApp will ask who to send it to.`,
    input: h('textarea', { name: 'message', rows: '6', maxlength: '1000' }),
  });
  message.input.value = reminderText(shortName(friend, friends), entries);
  // A plain link: it only opens WhatsApp. This app can't send anything itself.
  const open = h('a', { class: 'main-button', target: '_blank', rel: 'noopener noreferrer' }, 'Open WhatsApp');
  const drawLink = () => { open.href = whatsappLink(friend.phone, message.input.value.trim()); };
  message.input.addEventListener('input', drawLink);
  drawLink();

  return h('div', { class: 'screen' },
    pageHeader({ title: 'Remind', help: `${friend.name} owes you ${formatPaise(balance)}.`, parent: '/remind' }),
    h('section', { class: 'panel stack', 'aria-label': 'Reminder' }, message.element, open),
    h('a', { class: 'plain-button wide', href: `#/qr/${id}` }, 'Show UPI QR code'));
}
