import { listEntries, getSetting } from '../db.js';
import { h, money, mainAction } from '../ui.js';
import { icon } from '../icons.js';
import { balancesByFriend, totals, monthSummary } from '../logic/balances.js';
import { formatPaise } from '../logic/money.js';
import { backupOverdue } from '../logic/backup.js';
import { today, monthName } from '../logic/dates.js';

const MENU = [
  ['friends', 'Friends', '#/friends'],
  ['items', 'Items', '#/items'],
  ['history', 'History', '#/history'],
  ['split', 'Split', '#/split'],
  ['settle', 'Settle up', '#/settle'],
  ['remind', 'Remind', '#/remind'],
  ['spending', 'Spending', '#/spending'],
  ['backup', 'Backup', '#/backup'],
];

const people = (word, count) => (count === 0 ? `${word} no one` : `${word} ${count} ${count === 1 ? 'friend' : 'friends'}`);

function monthPanel(entries) {
  const date = today();
  const { paidPaise, backPaise, percent } = monthSummary(entries, date.slice(0, 7));
  const title = h('h2', { class: 'month-title' }, monthName(date));
  if (percent === null) {
    return h('section', { class: 'panel month' }, title,
      h('p', { class: 'month-line' }, backPaise > 0
        ? `Nothing paid for friends yet. You got ${formatPaise(backPaise)} back.`
        : "You haven't paid for a friend this month."));
  }
  const fill = h('div', { class: 'bar-fill' });
  fill.style.width = `${percent}%`;
  return h('section', { class: 'panel month' },
    h('div', { class: 'month-top' }, title, h('span', { class: 'month-title' }, `${percent}% back`)),
    h('div', { class: 'bar', 'aria-hidden': 'true' }, fill),
    h('p', { class: 'month-line' }, `You paid ${formatPaise(paidPaise)} and got ${formatPaise(backPaise)} back`));
}

export async function homeScreen() {
  const [entries, lastBackupAt] = await Promise.all([listEntries(), getSetting('lastBackupAt')]);
  const overdue = backupOverdue(entries, lastBackupAt, today());
  const { getPaise, getCount, owePaise, oweCount } = totals(balancesByFriend(entries));
  return h('div', { class: 'screen home' },
    h('header', { class: 'home-header' },
      h('h1', { class: 'app-name', tabindex: '-1' }, 'Hostel Ledger'),
      h('a', { class: 'icon-only', href: '#/settings', 'aria-label': 'Settings' }, icon('settings', 24))),
    h('section', { class: 'panel balances', 'aria-label': 'Balances' },
      h('a', { class: 'half', href: '#/get' },
        h('span', { class: 'half-label' }, "You'll get"),
        money(getPaise, { tone: 'get', size: 'large', key: 'home-get' }),
        h('span', { class: 'half-label' }, people('from', getCount))),
      h('a', { class: 'half', href: '#/owe' },
        h('span', { class: 'half-label' }, 'You owe'),
        money(owePaise, { tone: 'owe', size: 'medium', key: 'home-owe' }),
        h('span', { class: 'half-label' }, people('to', oweCount)))),
    overdue !== null && h('a', { class: 'panel notice', href: '#/backup' },
      h('span', { class: 'row-name' }, 'Time to save a backup'),
      h('span', { class: 'row-note' }, lastBackupAt ? `Your last one was ${overdue} days ago.` : 'You have no copy of your data yet.')),
    h('nav', { class: 'panel menu', 'aria-labelledby': 'menu-title' },
      h('h2', { class: 'panel-title', id: 'menu-title' }, 'Menu'),
      h('div', { class: 'menu-grid' }, MENU.map(([name, label, href]) =>
        h('a', { class: 'menu-item', href }, h('span', { class: 'menu-icon' }, icon(name, 30)), label)))),
    monthPanel(entries),
    mainAction('Add expense', '#/expense', 'plus'));
}
