// The lists behind the two halves of the home panel. side is "get" or "owe".
import { listFriends, listEntries } from '../db.js';
import { h, pageHeader, emptyMessage, friendRow } from '../ui.js';
import { balancesByFriend, totals } from '../logic/balances.js';
import { formatPaise } from '../logic/money.js';

export async function balanceListScreen(side) {
  const [friends, entries] = await Promise.all([listFriends(), listEntries()]);
  const balances = balancesByFriend(entries);
  const { getPaise, owePaise } = totals(balances);
  const isGet = side === 'get';
  const sign = isGet ? 1 : -1;
  // Biggest amount first.
  const rows = friends
    .map((friend) => ({ friend, balance: balances.get(friend.id) ?? 0 }))
    .filter(({ balance }) => balance * sign > 0)
    .sort((a, b) => (b.balance - a.balance) * sign);

  return h('div', { class: 'screen' },
    pageHeader({
      title: isGet ? "You'll get" : 'You owe',
      help: `${formatPaise(isGet ? getPaise : owePaise)} in total, biggest first.`,
      parent: '/',
    }),
    h('section', { class: 'panel list-panel', 'aria-label': 'Friends' }, rows.length > 0
      ? h('ul', { class: 'rows' }, rows.map(({ friend, balance }) => friendRow(friend, balance)))
      : isGet
        ? emptyMessage('No one owes you', 'When you pay for a friend, they show up here.')
        : emptyMessage("You don't owe anyone", 'When a friend pays for you, they show up here.')));
}
