import { getFriend, listEntries } from '../db.js';
import { h, pageHeader, emptyMessage, money, entryRow } from '../ui.js';
import { icon } from '../icons.js';
import { ENTRY_TYPES, balanceOf } from '../logic/balances.js';
import { newestFirst } from '../logic/history.js';

const BALANCE_LABEL = { get: 'They owe you', owe: 'You owe them', settled: 'All settled' };

export async function friendScreen({ id }) {
  const [friend, all] = await Promise.all([getFriend(id), listEntries()]);
  if (!friend) return null;
  const entries = all.filter((entry) => entry.friendId === id).sort(newestFirst);
  const balance = balanceOf(entries);
  const side = balance > 0 ? 'get' : balance < 0 ? 'owe' : 'settled';

  return h('div', { class: 'screen' },
    pageHeader({
      title: friend.name,
      help: [friend.nickname, friend.phone].filter(Boolean).join(' · ') || 'Tap an entry to change or delete it.',
      parent: '/friends',
      action: h('a', { class: 'icon-only', href: `#/friend/${id}/edit`, 'aria-label': 'Edit friend' }, icon('edit', 22)),
    }),
    h('section', { class: 'panel balance', 'aria-label': 'Balance' },
      h('span', { class: 'half-label' }, BALANCE_LABEL[side]),
      money(balance, { tone: side === 'settled' ? null : side, size: 'large', key: `friend-${id}` })),
    h('section', { class: 'panel', 'aria-labelledby': 'add-title' },
      h('h2', { class: 'panel-title', id: 'add-title' }, 'Add an entry'),
      h('div', { class: 'type-grid' }, Object.entries(ENTRY_TYPES).map(([type, { label }]) =>
        h('a', { class: 'plain-button', href: `#/friend/${id}/add/${type}` }, label)))),
    h('section', { class: 'panel list-panel', 'aria-labelledby': 'history-title' },
      h('h2', { class: 'panel-title', id: 'history-title' }, 'History'),
      entries.length > 0
        ? h('ul', { class: 'rows' }, entries.map((entry) => entryRow(entry)))
        : emptyMessage('No entries yet', 'Use a button above to add the first one.')));
}
