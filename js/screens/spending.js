// What I paid each month by category, and who has owed me the longest.
import { listFriends, listEntries, listSplits } from '../db.js';
import { h, pageHeader, emptyMessage, money, fitAmounts } from '../ui.js';
import { balancesByFriend } from '../logic/balances.js';
import { monthsOf, spendingByCategory, owingLongest } from '../logic/history.js';
import { today, daysBetween, friendlyDate, monthLabel } from '../logic/dates.js';

const FRIENDS_SHOWN = 5;

function categoryRow({ category, paise }, biggest) {
  const fill = h('div', { class: 'bar-fill plain-fill' });
  fill.style.width = `${(paise / biggest) * 100}%`;
  return h('li', { class: 'spend' },
    h('div', { class: 'spend-top' }, h('span', { class: 'row-name' }, category), money(paise)),
    h('div', { class: 'bar', 'aria-hidden': 'true' }, fill));
}

function waitingRow({ friend, since }, balance) {
  const days = daysBetween(since, today());
  const wait = days === 0 ? 'Since today' : `Since ${friendlyDate(since).replace('Yesterday', 'yesterday')}, ${days} ${days === 1 ? 'day' : 'days'}`;
  return h('li', {},
    h('a', { class: 'row', href: `#/friend/${friend.id}` },
      h('span', { class: 'row-main' },
        h('span', { class: 'row-name' }, friend.name),
        h('span', { class: 'row-note' }, wait)),
      h('span', { class: 'row-side' }, money(balance, { tone: 'get' }), h('span', { class: 'row-note' }, 'owes you'))));
}

export async function spendingScreen() {
  const [friends, entries, splits] = await Promise.all([listFriends(), listEntries(), listSplits()]);
  const thisMonth = today().slice(0, 7);
  const months = monthsOf([{ date: thisMonth }, ...entries.filter((entry) => entry.type === 'i_paid')]);
  const balances = balancesByFriend(entries);
  const waiting = owingLongest(friends, entries).slice(0, FRIENDS_SHOWN);

  const result = h('div', { 'aria-live': 'polite' });
  // Kept with this place in the browser's history, like the filters in History.
  const month = h('select', {
    class: 'filter',
    'aria-label': 'Month',
    onchange: () => {
      history.replaceState({ ...history.state, month: month.value }, '');
      draw();
      fitAmounts(result);
    },
  }, months.map((one) => h('option', { value: one }, monthLabel(one))));
  month.value = months.includes(history.state?.month) ? history.state.month : thisMonth;

  function draw() {
    const rows = spendingByCategory(entries, splits, month.value);
    const total = rows.reduce((sum, row) => sum + row.paise, 0);
    result.replaceChildren(...(rows.length === 0
      ? [emptyMessage('Nothing paid', `You didn't pay for anything in ${monthLabel(month.value)}.`)]
      : [h('div', { class: 'spend-total' }, h('span', { class: 'half-label' }, 'You paid'), money(total, { size: 'large' })),
        h('ul', { class: 'rows' }, rows.map((row) => categoryRow(row, rows[0].paise)))]));
  }
  draw();

  return h('div', { class: 'screen' },
    pageHeader({ title: 'Spending', help: 'Paid for friends, plus your share of splits.', parent: '/' }),
    h('section', { class: 'panel', 'aria-label': 'Spending by category' }, month, result),
    h('section', { class: 'panel list-panel', 'aria-labelledby': 'waiting-title' },
      h('h2', { class: 'panel-title', id: 'waiting-title' }, 'Owing you the longest'),
      waiting.length > 0
        ? h('ul', { class: 'rows' }, waiting.map((row) => waitingRow(row, balances.get(row.friend.id))))
        : emptyMessage('No one owes you', 'When you pay for a friend, they show up here.')));
}
